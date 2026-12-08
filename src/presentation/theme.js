// Presentation theme: presenter brand as the base, prospect brand as the accent.
// Colors are nudged so they stay readable on the light stage.
const DEFAULT = { primary: '#7c3aed', accent: '#0891b2', secondary: '#db2777' };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function toHsl(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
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
function fromHsl({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}
const valid = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
// keep a color vivid and dark enough to read on #f6f7fb
const readable = (hex) => {
  const c = toHsl(hex);
  return fromHsl({ h: c.h, s: clamp(c.s, 0.45, 0.95), l: clamp(c.l, 0.32, 0.52) });
};

export function deriveTheme(presenter = [], prospect = []) {
  const p = presenter.filter(valid);
  const q = prospect.filter(valid);
  if (!p.length && !q.length) return { ...DEFAULT, custom: false };
  const primary = readable(p[0] || q[0]);
  const accent = readable(q[0] && q[0] !== p[0] ? q[0] : (p[1] || q[1] || DEFAULT.accent));
  const secondary = readable(p[1] || q[1] || p[2] || DEFAULT.secondary);
  return { primary, accent, secondary, custom: true };
}

// CSS variables for the copy, tags, and stat number
export function themeVars(theme) {
  const t = theme?.primary ? theme : DEFAULT;
  return {
    '--t-primary': t.primary,
    '--t-accent': t.accent,
    '--t-soft': `color-mix(in srgb, ${t.primary} 14%, white)`,
    '--t-grad': `linear-gradient(120deg, ${t.primary}, ${t.accent})`,
  };
}
