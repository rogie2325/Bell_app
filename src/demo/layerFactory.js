// New pieces the presenter adds to a slide (text, shape, image, icon): their
// starting size and entrance, placed where they were dropped or in the middle.
import { cleanLook } from '../presentation/look';

export const LAYER_LABELS = { text: 'Your text', shape: 'Your shape', image: 'Your image', icon: 'Your icon' };
const MADE = {
  text: { text: 'Your text', font: 'head', size: 64, w: 600, h: 90 },
  shape: { shape: 'pill', w: 360, h: 120 },
  icon: { icon: 'Sparkles', w: 140, h: 140 },
  image: { shape: 'rect', w: 480, h: 300 },
};
// Drag data type for the Add row's chips.
export const DRAG_TYPE = 'application/x-bell-layer';

// Returns { look, piece } with the new layer added, centred on (cx, cy) in
// slide units when given.
export function addLayer(look, type, { cx, cy, ...extra } = {}) {
  const id = `l${Math.random().toString(36).slice(2, 8)}`;
  const made = MADE[type];
  const w = made.w;
  const h = made.h;
  const x = Number.isFinite(cx) ? cx - w / 2 : 850 - w / 2;
  const y = Number.isFinite(cy) ? cy - h / 2 : 340 - h / 2;
  const next = cleanLook({ ...(look || {}), layers: [...(look?.layers || []), { id, type, x, y, anim: 'rise', delay: 12, ...made, ...extra }] });
  const ok = next?.layers?.some((l) => l.id === id);
  return { look: next, piece: ok ? { part: id, caps: 'layer', label: LAYER_LABELS[type] } : null };
}
