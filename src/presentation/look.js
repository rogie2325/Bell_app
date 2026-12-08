// Per-slide customization ("look"): a photo, an accent colour and a corner
// shape the presenter picks by clicking the slide in the studio. Plain data so
// the studio, the room (which sanitizes what guests receive) and the slides
// share one definition.
export const SHAPES = [
  { id: 'square', label: 'Square', r: 0 },
  { id: 'soft', label: 'Soft', r: 14 },
  { id: 'round', label: 'Round', r: 34 },
];
export const LOOK_COLORS = ['#111111', '#ffffff', '#7c3aed', '#2563eb', '#0d9488', '#16a34a', '#f59e0b', '#ea580c', '#e11d48', '#db2777'];

const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
const https = (v) => (typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v) && v.length <= 600 ? v : null);

const num = (v, lo, hi) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : null);
// How a photo sits in its frame: the point that stays in view (x, y as 0..100),
// zoom (1..3), fill the frame or fit inside it, and black and white.
export const PHOTO_FRAME_DEFAULT = { x: 50, y: 50, zoom: 1, fit: 'fill', mono: false };
export function cleanFrame(f) {
  if (!f || typeof f !== 'object') return null;
  const out = {
    x: num(f.x, 0, 100) ?? 50,
    y: num(f.y, 0, 100) ?? 50,
    zoom: num(f.zoom, 1, 3) ?? 1,
    fit: f.fit === 'fit' ? 'fit' : 'fill',
    mono: f.mono === true,
  };
  const d = PHOTO_FRAME_DEFAULT;
  const same = Math.round(out.x) === d.x && Math.round(out.y) === d.y && out.zoom === 1 && out.fit === 'fill' && !out.mono;
  return same ? null : { ...out, x: Math.round(out.x), y: Math.round(out.y), zoom: Math.round(out.zoom * 100) / 100 };
}

const one = (l) => {
  if (!l || typeof l !== 'object') return null;
  const out = { photo: https(l.photo), color: hex(l.color), shape: SHAPES.some((s) => s.id === l.shape) ? l.shape : null };
  const frame = out.photo ? cleanFrame(l.frame) : null;
  if (frame) out.frame = frame;
  return out.photo || out.color || out.shape ? out : null;
};

// Text styling a presenter can set on any text: font, weight, italic, caps,
// alignment, letter spacing (em) and line height. "template" keeps the slide's own.
export const TEXT_FONTS = [
  { id: 'inter', label: 'Inter' }, { id: 'grotesk', label: 'Grotesk' }, { id: 'poppins', label: 'Poppins' },
  { id: 'serif', label: 'Serif' }, { id: 'times', label: 'Times' }, { id: 'condensed', label: 'Condensed' }, { id: 'mono', label: 'Mono' },
];
export const TEXT_WEIGHTS = [{ id: 400, label: 'Regular' }, { id: 500, label: 'Medium' }, { id: 700, label: 'Bold' }, { id: 800, label: 'Heavy' }];
export const TEXT_LEADING = [{ id: 0.95, label: 'Tight' }, { id: 1.15, label: 'Normal' }, { id: 1.4, label: 'Airy' }];
export const textStyle = (v, fonts = TEXT_FONTS.map((f) => f.id)) => {
  const out = {};
  if (fonts.includes(v?.font)) out.font = v.font;
  if (TEXT_WEIGHTS.some((w) => w.id === v?.weight)) out.weight = v.weight;
  if (v?.italic === true) out.italic = true;
  if (v?.upper === true) out.upper = true;
  if (['left', 'center', 'right'].includes(v?.align)) out.align = v.align;
  const track = num(v?.track, -0.08, 0.4);
  if (track !== null && Math.abs(track) > 0.001) out.track = Math.round(track * 1000) / 1000;
  if (TEXT_LEADING.some((l) => l.id === v?.lh)) out.lh = v.lh;
  return out;
};

// Where a piece sits and how big it is, set by dragging it in the studio:
// x, y move it (slide units), s scales it, hidden takes it off the slide.
const place = (v) => {
  const out = {};
  const x = num(v?.x, -1700, 1700);
  const y = num(v?.y, -1000, 1000);
  const s = num(v?.s, 0.25, 4);
  if (x !== null && Math.round(x) !== 0) out.x = Math.round(x);
  if (y !== null && Math.round(y) !== 0) out.y = Math.round(y);
  if (s !== null && Math.abs(s - 1) > 0.005) out.s = Math.round(s * 100) / 100;
  if (v?.hidden === true) out.hidden = true;
  return out;
};
// Any element can be picked on the preview. Elements the template does not
// name are found again by their place in the slide (a child-position path).
const SEL = /^\[data-(template|variant)="[a-z]{2,20}"\]( > [a-z0-9]{1,10}:nth-child\(\d{1,3}\)){1,24}$/;
const piece = (v) => {
  const out = { ...(one(v) || {}), ...place(v), ...textStyle(v) };
  if (typeof v?.sel === 'string' && SEL.test(v.sel)) out.sel = v.sel;
  if (v?.fill === true) out.fill = true;
  if (v?.inl === true) out.inl = true;
  if (typeof v?.name === 'string' && v.name.trim()) out.name = v.name.trim().slice(0, 30);
  // text pieces may carry their own size (a multiplier on the template's)
  const size = num(v?.size, 0.4, 3);
  if (size !== null && Math.abs(size - 1) > 0.005) out.size = Math.round(size * 100) / 100;
  return Object.keys(out).length ? out : null;
};

// Pieces the presenter adds on top of the template: text, a shape, an image or
// an icon, each with its own entrance (they are pre-animated like the rest).
export const LAYER_TYPES = ['text', 'shape', 'image', 'icon'];
export const LAYER_ANIMS = [
  { id: 'rise', label: 'Rise in' },
  { id: 'pop', label: 'Pop in' },
  { id: 'fade', label: 'Fade in' },
  { id: 'slide', label: 'Slide in' },
  { id: 'none', label: 'No animation' },
];
export const LAYER_SHAPES = ['rect', 'pill', 'circle'];
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const cleanLayer = (l) => {
  if (!l || typeof l !== 'object' || !LAYER_TYPES.includes(l.type) || !/^l[a-z0-9]{1,12}$/.test(l.id || '')) return null;
  const out = {
    id: l.id, type: l.type,
    x: num(l.x, -400, 2100) ?? 100, y: num(l.y, -400, 1080) ?? 100,
    w: num(l.w, 20, 1700) ?? 400, h: num(l.h, 20, 1080) ?? 120,
    anim: LAYER_ANIMS.some((a) => a.id === l.anim) ? l.anim : 'rise',
    delay: num(l.delay, 0, 60) ?? 10,
  };
  if (l.hidden === true) out.hidden = true;
  const color = hex(l.color);
  if (color) out.color = color;
  if (l.type === 'text') {
    // empty is allowed while someone is retyping it; only a missing text gets the default
    out.text = typeof l.text === 'string' ? str(l.text, 300) : 'Your text';
    out.size = num(l.size, 12, 240) ?? 56;
    out.align = ['left', 'center', 'right'].includes(l.align) ? l.align : 'left';
    if (l.bold === true) out.bold = true;
    // head and body follow the template's fonts; the rest are fixed faces
    Object.assign(out, textStyle(l, ['head', 'body', ...TEXT_FONTS.map((f) => f.id)]));
    out.font = out.font || 'head';
    out.align = out.align || 'left';
  }
  if (l.type === 'shape') out.shape = LAYER_SHAPES.includes(l.shape) ? l.shape : 'rect';
  if (l.type === 'image') {
    out.photo = https(l.photo);
    if (!out.photo) return null;
    const frame = cleanFrame(l.frame);
    if (frame) out.frame = frame;
    out.shape = LAYER_SHAPES.includes(l.shape) ? l.shape : 'rect';
  }
  if (l.type === 'icon') out.icon = /^[A-Za-z0-9:-]{1,40}$/.test(l.icon || '') ? l.icon : 'Sparkles';
  // a transparent icon has no circle behind it; its colour goes to the icon itself
  if (l.type === 'icon' && l.bare === true) out.bare = true;
  return out;
};

// A slide's look: slide-wide photo, colour and corners; `parts`, settings for
// single pieces of the template (a tile, a bar, the headline) keyed by the id
// the template gives that piece; and `layers`, pieces the presenter added.
export function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const out = one(l) || {};
  const bg = hex(l.bg);
  if (bg) out.bg = bg;
  const parts = {};
  if (l.parts && typeof l.parts === 'object') {
    for (const [id, v] of Object.entries(l.parts).slice(0, 40)) {
      const c = /^[a-z0-9-]{1,24}$/.test(id) ? piece(v) : null;
      if (c) parts[id] = c;
    }
  }
  if (Object.keys(parts).length) out.parts = parts;
  // groups: pieces that select, move and resize together
  if (Array.isArray(l.groups)) {
    const groups = l.groups.slice(0, 12).map((g) => {
      if (!/^g[a-z0-9]{1,10}$/.test(g?.id || '') || !Array.isArray(g.members)) return null;
      const members = g.members.slice(0, 20).map((m) => {
        if (!/^[a-z0-9-]{1,24}$/.test(m?.part || '')) return null;
        const o = { part: m.part, label: str(m.label, 30) || 'Piece', caps: str(m.caps, 40) };
        if (typeof m.sel === 'string' && SEL.test(m.sel)) o.sel = m.sel;
        if (m.fill === true) o.fill = true;
        if (m.inl === true) o.inl = true;
        return o;
      }).filter(Boolean);
      return members.length > 1 ? { id: g.id, members } : null;
    }).filter(Boolean);
    if (groups.length) out.groups = groups;
  }
  if (Array.isArray(l.layers)) {
    const layers = l.layers.map(cleanLayer).filter(Boolean).slice(0, 12);
    if (layers.length) out.layers = layers;
  }
  return Object.keys(out).length ? out : null;
}

// Where each template has room for a photo ("cover" is the first title slide).
const SLOTS = {
  sales: ['title', 'stat', 'flow', 'cta'],
  creativity: ['cover', 'title', 'orbit', 'cta'],
  analytics: ['title', 'cta'],
  data: ['cover', 'title'],
  innovation: ['title', 'stat', 'orbit'],
};
export function hasPhotoSlot(mode, kind, index) {
  const k = kind === 'title' && index === 0 ? 'cover' : kind;
  return (SLOTS[mode] || []).includes(k);
}
