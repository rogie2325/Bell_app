// Picking on the slide preview, like a design tool's deep select: the element
// under the pointer becomes the selection. Pieces the template names
// (data-part) are used as they are; text inside a named text block selects the
// block; anything else that is visible on its own (a filled box, words, an
// image or drawing) is picked by its place in the slide, so it can be moved,
// resized, recoloured or deleted like the rest.
const ROOT = '[data-template], [data-variant]';

// the whole bar chart: its numbers and labels are edited, not its bars
export const CHART = { part: 'chart', caps: 'chart', label: 'Bar chart' };
export const STEPS = { part: 'steps', caps: 'steps', label: 'Steps' };
export const LINKS = { part: 'links', caps: 'links', label: 'Connections' };
// which named pieces belong to a locked component
export const LOCKED = [
  [/^bar-\d+$/, CHART],
  [/^step-\d+$/, STEPS],
  [/^(chip-\d+|hub|phone)$/, LINKS],
];
const named = (el) => ({ part: el.dataset.part, caps: el.dataset.edit, label: el.dataset.label });

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function byPath(target, root, kind) {
  const steps = [];
  let el = target;
  while (el && el !== root) {
    const parent = el.parentElement;
    if (!parent) return null;
    steps.unshift(`${el.tagName.toLowerCase()}:nth-child(${[...parent.children].indexOf(el) + 1})`);
    el = parent;
  }
  if (el !== root || !steps.length || steps.length > 24) return null;
  const rootSel = root.dataset.template ? `[data-template="${root.dataset.template}"]` : `[data-variant="${root.dataset.variant}"]`;
  const sel = `${rootSel} > ${steps.join(' > ')}`;
  const text = target.textContent.trim().replace(/\s+/g, ' ');
  const label = kind === 'text' ? (text.length > 22 ? `${text.slice(0, 21)}…` : text) || 'Text' : kind === 'media' ? 'Graphic' : 'Box';
  return {
    part: `a${hash(sel)}`.slice(0, 24),
    caps: kind === 'fill' ? 'color shape' : kind === 'text' ? 'text' : 'move',
    label,
    sel,
    fill: kind === 'fill',
    inl: getComputedStyle(target).display === 'inline',
  };
}

// `deep` (double-click) picks inside groups, like a design tool.
export function pickAt(x, y, { deep = false } = {}) {
  const hits = document.elementsFromPoint(x, y).filter((el) => el.closest('.bd-slide-click'));
  for (const el of hits) {
    // bars are not edited one by one: their numbers and labels are words, the bars select the whole chart
    // infographic components (a bar chart, pricing cards) are one piece:
    // they move and resize whole, and their numbers and words are edited in their fields
    for (let n = el.closest('[data-part]'); n; n = n.parentElement?.closest('[data-part]')) {
      const hit = LOCKED.find(([re]) => re.test(n.dataset.part));
      if (hit) return hit[1];
    }
    const locked = el.closest('[data-group="lock"]');
    if (locked?.dataset.part) return named(locked);
    // other groups are one piece unless double-clicked
    const group = !deep && el.closest('[data-group]');
    if (group?.dataset.part) return named(group);
    const own = el.closest('[data-part]');
    if (own === el) return named(el);
    if (own && /\b(text|layer)\b/.test(own.dataset.edit || '')) return named(own);
    const target = el.closest('svg') || el;
    const root = target.closest(ROOT);
    if (!root || target === root) {
      if (own) return named(own);
      continue;
    }
    const st = getComputedStyle(target);
    const fill = st.backgroundColor && st.backgroundColor !== 'rgba(0, 0, 0, 0)' && st.backgroundColor !== 'transparent';
    const words = [...target.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const media = /^(img|svg|canvas)$/i.test(target.tagName);
    if (words) return byPath(target, root, 'text') || (own && named(own));
    if (fill) return byPath(target, root, 'fill') || (own && named(own));
    if (media) return byPath(target, root, 'media') || (own && named(own));
    if (own) return named(own);
  }
  return null;
}
