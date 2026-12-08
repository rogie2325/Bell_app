// Small color helpers for deriving each presentation style from a brand pair.
export const hexToRgb = (hex) => {
  const n = String(hex || '#000000').replace('#', '');
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) || 0);
};

export const rgba = (hex, a) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};

export function toHsl(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s, l };
}

export function fromHsl(h, s, l) {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.min(1, Math.max(0, s));
  const ll = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}

// Shift a color's hue and set saturation/lightness (s can be a function of the source s).
export const shade = (hex, { dh = 0, s, l }) => {
  const c = toHsl(hex);
  return fromHsl(c.h + dh, typeof s === 'function' ? s(c.s) : s ?? c.s, l);
};

// Linear blend: t = 0 gives a, t = 1 gives b.
export const mix = (a, b, t) => {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};

// Figma's diagonal gradients run from 14.3% to 85.7% of the CSS 135deg line.
export const diag = (a, b, angle = 135) => `linear-gradient(${angle}deg, ${a} 14.3%, ${b} 85.7%)`;
