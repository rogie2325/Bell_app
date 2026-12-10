// Each template's typography and colours, so library styles (pricing card,
// timeline, quote...) are drawn in the look of whichever template is active.
import { CONDENSED, GROTESK, INTER, POPPINS, ROBOTO_MONO, SERIF, TIMES } from '../fonts';

const SALES = {
  head: TIMES, headWeight: 400, headTrack: '-0.02em', body: INTER, small: ROBOTO_MONO, smallUpper: true,
  ink: '#111111', muted: '#5c5c58', card: '#111111', cardInk: '#f5f5f3', soft: '#e7e6e1', accent: '#111111', line: '#111111', radius: 5, pill: 5, dark: false,
};
const CREATIVITY = {
  head: SERIF, headWeight: 400, headTrack: '-0.005em', body: CONDENSED, small: CONDENSED, smallUpper: false,
  ink: '#171717', muted: '#6d6a60', card: '#171717', cardInk: '#ffffff', soft: 'rgba(134, 128, 105, 0.2)', accent: '#171717', line: '#171717', radius: 32, pill: 32, dark: false,
};
const ANALYTICS = {
  head: INTER, headWeight: 600, headTrack: '-0.025em', body: INTER, small: INTER, smallUpper: true,
  ink: '#ffffff', muted: '#bcc0c5', card: '#ffffff', cardInk: '#000000', soft: 'rgba(255, 255, 255, 0.08)', accent: '#92ffb0', line: '#73777c', radius: 20, pill: 999, dark: true,
};
const DATA = {
  head: POPPINS, headWeight: 700, headTrack: '0em', body: POPPINS, small: POPPINS, smallUpper: false,
  ink: '#592941', muted: '#8a6a7a', card: '#ffffff', cardInk: '#592941', soft: '#ffffff', accent: '#52b788', line: '#592941', radius: 20, pill: 999, dark: false,
};
const PRODUCT_LIGHT = {
  head: GROTESK, headWeight: 400, headTrack: '-0.05em', body: INTER, small: INTER, smallUpper: false,
  ink: '#000000', muted: '#6b6b6b', card: '#000000', cardInk: '#ffffff', soft: '#efefef', accent: '#000000', line: '#000000', radius: 4, pill: 999, dark: false,
};
const PRODUCT_DARK = { ...PRODUCT_LIGHT, ink: '#ffffff', muted: 'rgba(255, 255, 255, 0.7)', card: '#ffffff', cardInk: '#000000', soft: 'rgba(255, 255, 255, 0.1)', accent: '#ffffff', line: '#ffffff', dark: true };

// The product review alternates dark section slides and white content slides.
const productDark = (kind, index) => (kind === 'title' && index === 0) || kind === 'cta' || kind === 'orbit';

const BELL = {
  head: INTER, headWeight: 700, headTrack: '-0.035em', body: INTER, small: INTER, smallUpper: false,
  ink: '#12142a', muted: '#4b5072', card: '#6d28d9', cardInk: '#ffffff', soft: '#ffffff', accent: '#7c3aed', line: '#12142a', radius: 34, pill: 999, dark: false,
};

export function themeFor(mode, kind, index) {
  if (mode === 'bell') return BELL;
  if (mode === 'creativity') return CREATIVITY;
  if (mode === 'analytics') return ANALYTICS;
  if (mode === 'data') return DATA;
  if (mode === 'innovation') return productDark(kind, index) ? PRODUCT_DARK : PRODUCT_LIGHT;
  return SALES;
}
