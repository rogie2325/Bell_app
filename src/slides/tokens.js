// Design tokens for the three presentation styles, measured from the Figma file
// "Bell Live · Presentation templates": A light stage (analytics), B bold brand
// (innovation), C editorial (creativity). Colors derive from the presenter
// (primary/secondary) and prospect (accent) brands so any pair looks native;
// with the Plaith pair they reproduce the Figma values.
import { diag, mix, rgba, shade } from './color';

export const FIGMA_THEME = { primary: '#c75d28', accent: '#1d4ed8', secondary: '#d77c32' };

// Per-style geometry in the 1920 x 1080 design box.
export const GEO = {
  A: {
    cx: 1410, cy: 540,
    title: { r1: 600, r2: 440, orbit: [720, 250], orbitW: 3, disc: 230, icon: 101, dots: [[1740, 600, 18, 'a'], [1110, 470, 12, 'p']] },
    steps: { cx: 1420, spacing: 240, yDown: 580, yUp: 490, disc: 118, ring: 0, icon: 52, discStroke: 3.54, lastDisc: 118, numDown: 96, labelGap: 6, numH: 24, label: 230, pulses: true },
    gauge: { d: 500, dashed: 0, disc: 180, icon: 79 },
    orbit: { inner: [640, 240], outer: [860, 340], center: 170, centerIcon: 75, back: 74, backIcon: 33, backStroke: 2.22, front: 92, frontIcon: 40, frontStroke: 2.76, chipGapBack: 20, chipGapFront: 10 },
    bars: { cx: 1410, baseY: 820, baseW: 770, baseH: 3, barW: 150, gap: 80, maxH: 470, valueGap: 14, valueH: 48, labelGap: 22, chipGap: 15, chip: true },
    cta: { rings: [640, 500, 360], ringW: 3, dotR: 250, dot: 10, disc: 220, icon: 97 },
  },
  C: {
    cx: 1395, cy: 580,
    card: { x: 995, y: 200, w: 800, h: 760, r: 40 },
    title: { r1: 468, r2: 343, orbit: [562, 195], orbitW: 3, disc: 179, icon: 79, dots: [] },
    steps: { cx: 1395, spacing: 193.33, yDown: 610, yUp: 540, disc: 104, ring: 0, icon: 46, discStroke: 2.6, numDown: 70, labelGap: 4, numH: 34, label: 180, pulses: false },
    gauge: { d: 390, dashed: 0, disc: 140, icon: 62 },
    orbit: { inner: [560, 210], outer: [700, 290], center: 140, centerIcon: 62, back: 62, backIcon: 27, backStroke: 2, front: 78, frontIcon: 34, frontStroke: 2, chipGapBack: 20, chipGapFront: 9 },
    bars: { cx: 1395, baseY: 810, baseW: 608, baseH: 2, barW: 120, gap: 64, maxH: 380, valueGap: -2, valueH: 60, labelGap: 18, chipGap: 12, chip: false },
    cta: { rings: [520, 400, 290], ringW: 2.5, dotR: 0, dot: 0, disc: 180, icon: 79 },
  },
};
GEO.B = {
  ...GEO.A,
  steps: { ...GEO.A.steps, cx: 1415, spacing: 243.33, discStroke: 3 },
};

// The steps connector: cubic offsets for a down-to-up hop, per style.
export const CURVES = {
  A: { down: [80, -110, 160, -200], up: [80, -110, 160, -20] },
  B: { down: [80, -110, 163, -199], up: [80, -109, 163, -20] },
  C: { down: [60, -90, 133, -159], up: [60, -89, 133, -20] },
};

const ink = { ink: '#12142a', body: '#3a3f5c', muted: '#6b7091' };

function light({ primary: P, accent: A, secondary: S }) {
  return {
    id: 'analytics', geo: 'A', dark: false,
    bg: '#f6f7fb',
    glows: [{ x: 1050, y: -70, d: 900, color: rgba(P, 0.07), blur: 80 }, { x: -50, y: 550, d: 700, color: rgba(A, 0.05), blur: 80 }],
    particles: { p: P, a: A },
    header: null,
    ...ink,
    copy: { x: 150, w: 780, bodyW: 720, centerY: 510, gap: 26 },
    eyebrow: { bg: mix(P, '#ffffff', 0.86), color: P, padX: 22 },
    head: { serif: false, size: 86, lh: 1, ls: '-0.03em', color: ink.ink },
    bodyText: { size: 30, lh: 1.45, color: ink.body },
    stat: { serif: false, size: 168, lh: 1, ls: '-0.04em', fill: `linear-gradient(90deg, ${P}, ${A})` },
    statLabel: { size: 24, color: ink.muted, w: 700 },
    collab: { name: ink.ink, cross: ink.muted, prospect: A, logoInk: A, photo: diag(shade(P, { dh: 5, l: 0.725 }), P) },
    disc: { bg: diag(P, A), shadow: '0 20px 50px rgba(18, 20, 41, 0.22)', icon: '#ffffff' },
    orbit: { inner: rgba(A, 0.45), innerW: 2.5, outer: rgba(P, 0.3), outerW: 2 },
    title: { r1: rgba(P, 0.18), r1W: 2, r2: rgba(A, 0.25), r2W: 2, orbit: rgba(S, 0.5), dotA: A, dotP: P },
    sat: { fill: '#ffffff', stroke: null, shadow: '0 10px 26px rgba(18, 20, 41, 0.10)', icon: P },
    halo: [rgba(P, 0.06), rgba(A, 0.07), rgba(P, 0.10)], pulse: rgba(P, 0.16),
    chip: { bg: '#ffffff', color: ink.ink, shadow: '0 6px 18px rgba(18, 20, 41, 0.10)', size: 21, h: 43, padX: 18 },
    steps: { ring: rgba(A, 0.35), connector: rgba(P, 0.45), connW: 3, dash: '2 10', pulse: A, num: { serif: false, size: 20, color: A }, label: { size: 25, lh: 1.2, color: ink.ink }, lastShadow: '0 20px 50px rgba(18, 20, 41, 0.22)' },
    gauge: { track: '#e3e6f0', from: P, to: A, dashed: rgba(A, 0.3) },
    bars: { base: '#e3e6f0', top: 0.75, value: { serif: false, size: 40 }, label: { size: 24, color: ink.muted }, shadow: '0 14px 30px rgba(18, 20, 41, 0.14)', main: P, accent: A },
    cta: { rings: [rgba(P, 0.22), rgba(A, 0.35), rgba(S, 0.55)], dots: [rgba(P, 0.7), rgba(A, 0.7)] },
  };
}

function bold({ primary: P, accent: A, secondary: S }) {
  const pT = shade(P, { dh: 4, s: (s) => Math.min(0.85, s + 0.045), l: 0.682 });
  const aT = shade(A, { dh: -3, s: (s) => Math.min(1, s + 0.24), l: 0.78 });
  const sT = shade(S, { dh: 1, s: (s) => Math.min(0.9, s + 0.09), l: 0.773 });
  const text = shade(P, { dh: 6, s: 1, l: 0.973 });
  const body = shade(P, { dh: 4, s: 0.47, l: 0.86 });
  const muted = shade(P, { dh: 2, s: 0.29, l: 0.69 });
  return {
    id: 'innovation', geo: 'B', dark: true,
    bg: `linear-gradient(143deg, ${shade(P, { dh: -1, s: 0.44, l: 0.084 })} 14.3%, ${shade(P, { dh: -2, s: 0.43, l: 0.171 })} 85.7%)`,
    glows: [{ x: 1050, y: -30, d: 900, color: rgba(pT, 0.18), blur: 90 }, { x: -100, y: 600, d: 700, color: rgba(aT, 0.14), blur: 90 }],
    particles: { p: pT, a: aT },
    header: null,
    ink: text, body, muted,
    copy: { x: 150, w: 800, bodyW: 720, centerY: 510, gap: 26 },
    eyebrow: { bg: 'rgba(255, 255, 255, 0.12)', color: shade(P, { dh: 6, s: 0.8, l: 0.807 }), padX: 22 },
    head: { serif: false, size: 88, lh: 1, ls: '-0.03em', color: text },
    bodyText: { size: 30, lh: 1.45, color: body },
    stat: { serif: false, size: 168, lh: 1, ls: '-0.04em', fill: `linear-gradient(90deg, ${sT}, ${aT})` },
    statLabel: { size: 24, color: muted, w: 700 },
    collab: { name: text, cross: muted, prospect: aT, logoInk: A, photo: diag(shade(P, { dh: 5, l: 0.725 }), P) },
    orbit: { inner: rgba(aT, 0.5), innerW: 2.5, outer: rgba(pT, 0.4), outerW: 2 },
    disc: { bg: diag(pT, aT), shadow: `0 0 70px ${rgba(pT, 0.45)}`, icon: '#ffffff' },
    title: { r1: rgba(pT, 0.3), r1W: 2, r2: rgba(aT, 0.35), r2W: 2, orbit: rgba(sT, 0.6), dotA: aT, dotP: sT },
    sat: { fill: 'rgba(255, 255, 255, 0.14)', stroke: null, shadow: 'none', icon: text },
    halo: [rgba(pT, 0.09), rgba(aT, 0.10), rgba(sT, 0.14)], pulse: rgba(pT, 0.24),
    chip: { bg: 'rgba(255, 255, 255, 0.12)', color: text, shadow: 'none', size: 21, h: 43, padX: 18 },
    steps: { ring: rgba(aT, 0.4), connector: rgba(sT, 0.6), connW: 3, dash: '2 10', pulse: aT, num: { serif: false, size: 20, color: aT }, label: { size: 25, lh: 1.2, color: text }, lastShadow: `0 0 70px ${rgba(pT, 0.45)}` },
    gauge: { track: 'rgba(255, 255, 255, 0.12)', from: sT, to: aT, dashed: rgba(aT, 0.35) },
    bars: { base: 'rgba(255, 255, 255, 0.12)', top: 0.7, value: { serif: false, size: 40 }, label: { size: 24, color: muted }, shadow: 'none', main: pT, accent: aT },
    cta: { rings: [rgba(pT, 0.3), rgba(aT, 0.45), rgba(sT, 0.65)], dots: [rgba(sT, 0.8), rgba(aT, 0.8)] },
  };
}

function editorial({ primary: P, accent: A, secondary: S }) {
  const text = { ink: '#1b1713', body: '#4a4038', muted: '#8a7d70' };
  return {
    id: 'creativity', geo: 'C', dark: false,
    bg: '#fbf8f3',
    glows: [],
    particles: null,
    header: { color: text.muted, rule: 'rgba(27, 23, 19, 0.12)' },
    ...text,
    copy: { x: 150, w: 760, bodyW: 660, centerY: 560, gap: 28 },
    eyebrow: { bg: 'transparent', color: P, padX: 0 },
    head: { serif: true, size: 112, lh: 0.96, ls: '-0.01em', color: text.ink },
    bodyText: { size: 28, lh: 1.5, color: text.body },
    stat: { serif: true, italic: true, size: 180, lh: 0.96, ls: '0em', fill: null, color: P },
    statLabel: { size: 24, color: text.muted, w: 640 },
    collab: { name: text.ink, cross: text.muted, prospect: A, logoInk: A, photo: diag(shade(P, { dh: 5, l: 0.725 }), P) },
    orbit: { inner: rgba(A, 0.4), innerW: 2, outer: rgba(P, 0.28), outerW: 2 },
    card: { bg: '#ffffff', shadow: '0 24px 60px rgba(51, 38, 26, 0.08)' },
    disc: { bg: diag(P, A), shadow: '0 16px 40px rgba(51, 38, 26, 0.18)', icon: '#ffffff' },
    title: { r1: rgba(P, 0.18), r1W: 2, r2: rgba(A, 0.25), r2W: 2, orbit: rgba(S, 0.5), dotA: A, dotP: P },
    sat: { fill: mix(P, '#ffffff', 0.9), stroke: null, shadow: 'none', icon: P },
    halo: [rgba(P, 0.05), rgba(A, 0.06), rgba(S, 0.09)], pulse: rgba(P, 0.14),
    chip: { bg: '#ffffff', color: text.ink, shadow: '0 6px 16px rgba(51, 38, 26, 0.08)', size: 19, h: 39, padX: 18 },
    steps: { ring: 'transparent', connector: rgba(P, 0.45), connW: 2.5, dash: '2 9', pulse: A, num: { serif: true, size: 26, color: A }, label: { size: 21, lh: 1.22, color: text.ink }, lastShadow: '0 16px 40px rgba(51, 38, 26, 0.18)' },
    gauge: { track: '#ece6dc', from: P, to: A, dashed: 'transparent' },
    bars: { base: 'rgba(27, 23, 19, 0.15)', top: 0.72, value: { serif: true, size: 46 }, label: { size: 21, color: text.muted }, shadow: 'none', main: P, accent: A },
    cta: { rings: [rgba(P, 0.22), rgba(A, 0.32), rgba(S, 0.5)], dots: [] },
  };
}

const BUILDERS = { analytics: light, innovation: bold, creativity: editorial };
const valid = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

export function tokensFor(mode, theme) {
  const t = {
    primary: valid(theme?.primary) ? theme.primary : FIGMA_THEME.primary,
    accent: valid(theme?.accent) ? theme.accent : FIGMA_THEME.accent,
    secondary: valid(theme?.secondary) ? theme.secondary : FIGMA_THEME.secondary,
  };
  return (BUILDERS[mode] || light)(t);
}
