// Plain helpers shared by the five Figma templates (no JSX; components live in
// parts.jsx). Each template draws on the fixed CANVAS (1700 x 680, see
// layout.js) and exports Background and Content. Everything is a pure
// function of the frame.
import { CANVAS } from '../layout';
import { ease } from '../motion';

// "€12,400" style text for a stat, counted to fraction t (0..1) of its value.
export function statText(stat, t = 1) {
  const value = Number(stat?.value) || 0;
  const decimals = Math.min(3, (String(stat?.value ?? '').split('.')[1] || '').length);
  const n = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value * t);
  return `${stat?.prefix || ''}${n}${stat?.suffix || ''}`;
}
export const pad2 = (n) => String(n).padStart(2, '0');
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
// Bars normalized to 0..1 against the largest value (negatives treated as 0).
export function barShares(list = []) {
  const vals = list.map((b) => Math.max(0, Number(b?.value) || 0));
  const max = Math.max(...vals, 0);
  return vals.map((v) => (max > 0 ? v / max : 0));
}
export const W = CANVAS.w;
export const H = CANVAS.h;
// Every entrance lands by this frame; frames 78 to 89 are the still design.
export const DONE = 74;
export const clean = (v) => String(v ?? '').trim();
export const hasCollab = (c) => Boolean(clean(c?.presenterName) && clean(c?.prospectName));

// Start frame of item i when `count` items share the window [start, DONE - dur].
export const at = (i, count, start, dur, most = 8) => start + i * (count > 1 ? Math.max(0, Math.min(most, (DONE - start - dur) / (count - 1))) : 0);

// Fade and rise, as style.
export const up = (frame, start, dur = 20, dist = 26) => {
  const t = ease(frame, start, dur);
  return { opacity: t, translate: `0px ${(1 - t) * dist}px` };
};
// Fade and slide from the side, as style.
export const slide = (frame, start, dur = 22, dist = 40) => {
  const t = ease(frame, start, dur);
  return { opacity: t, translate: `${(1 - t) * dist}px 0px` };
};

// Splits a headline so its last clause can be set apart (italic in the serif
// templates): after a dash or comma, else the last two words of four or more.
export function emphasis(title) {
  const t = clean(title);
  const dash = t.search(/\s[—–-]\s(?=\S)/);
  if (dash > 0) return [t.slice(0, dash + 1), t.slice(dash + 1)];
  const comma = t.lastIndexOf(', ');
  if (comma > 8 && comma < t.length - 6) return [t.slice(0, comma + 1), ` ${t.slice(comma + 2)}`];
  const words = t.split(/\s+/);
  if (words.length >= 4) return [`${words.slice(0, -2).join(' ')} `, words.slice(-2).join(' ')];
  return [t, ''];
}

// Size in px scaled by the nearest Fit box.
export const fs = (px) => `calc(${px}px * var(--fit, 1))`;

// Running label like "Plaith / Molsbee Roofing".
export function runningLabel(collab, fallback = 'Presentation') {
  const a = clean(collab?.sellerName) || clean(collab?.presenterName);
  const b = clean(collab?.prospectName);
  return [a, b].filter(Boolean).join(' / ') || fallback;
}
export const firstName = (collab) => clean(collab?.presenterName).split(/\s+/)[0];

// Deterministic 0..1 noise for a cell (stable across renders).
export const hash = (a, b = 0, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

// Counts the stat up with the slide.
export const counted = (stat, frame, start = 10, dur = 44) => statText(stat, ease(frame, start, dur));

export const items = (cue) => (Array.isArray(cue?.items) ? cue.items.filter((b) => clean(b?.label) || Number(b?.value)) : []);
export const steps = (cue) => (Array.isArray(cue?.steps) ? cue.steps.map(clean).filter(Boolean) : []);
export const chips = (cue) => (Array.isArray(cue?.chips) ? cue.chips.map(clean).filter(Boolean) : []);
export const iconAt = (list, i, fallback) => (Array.isArray(list) && clean(list[i])) || fallback;
// The closing button's words, from the cue or a plain default.
export const buttonLabel = (cue) => clean(cue?.button).slice(0, 40) || 'Book the kickoff';

// ---------- the presenter's per-slide look ----------
const LUM = (h) => {
  const n = parseInt(h.slice(1), 16);
  const ch = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
};
// Contrast ratio between two colours (1 to 21).
export const contrast = (a, b) => { const x = LUM(a); const y = LUM(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Black or white, whichever reads better on `bg`.
export const onColor = (bg) => (LUM(bg) > 0.4 ? '#111111' : '#ffffff');
const RADII = { square: 0, soft: 14, round: 34 };
// What a template's kinds need from the look: accent, text on it, corner radius, photo.
export function lookKit(look, defAccent, defRadius) {
  const ac = look?.color || defAccent;
  return {
    ac,
    onAc: look?.color ? onColor(look.color) : null,
    rad: look?.shape ? RADII[look.shape] : defRadius,
    radOr: (def) => (look?.shape ? RADII[look.shape] : def),
    photo: look?.photo || null,
    frame: look?.frame || null,
    parts: look?.parts || {},
  };
}

// Style for a photo <Img> from its frame (focus point, zoom, fill or fit, black
// and white). `push` is the template's slow zoom on entry.
export function photoStyle(frame, push = 1) {
  const f = frame || {};
  const x = f.x ?? 50;
  const y = f.y ?? 50;
  return {
    position: 'absolute', inset: 0, width: '100%', height: '100%',
    objectFit: f.fit === 'fit' ? 'contain' : 'cover',
    objectPosition: `${x}% ${y}%`,
    transformOrigin: `${x}% ${y}%`,
    scale: String((f.zoom || 1) * push),
    filter: f.mono ? 'grayscale(1) contrast(1.05)' : 'none',
  };
}

// One piece of the slide (a tile, card, bar or disc) with its own settings on
// top of the slide's. `attrs` marks it for click-to-customize: its id, what it
// can change and a name for the panel.
export function partOf(L, id, label, caps = 'color shape photo') {
  const p = L.parts?.[id] || {};
  return {
    own: p.color || null, // a colour picked for this piece alone (drawn solid)
    ac: p.color || L.ac,
    onAc: p.color ? onColor(p.color) : L.onAc,
    rad: p.shape ? RADII[p.shape] : L.rad,
    photo: p.photo || null,
    // the frame that goes with whichever photo this piece shows
    frame: p.photo ? p.frame || null : L.frame || null,
    attrs: { 'data-part': id, 'data-edit': caps, 'data-label': label },
  };
}

// Marks a text block as a piece the presenter can select, move, resize and recolour.
export const textAttrs = (id, label) => ({ 'data-part': id, 'data-edit': 'text', 'data-label': label });
