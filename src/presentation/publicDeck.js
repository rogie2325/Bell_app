// What a guest's screen may receive of a deck: the public cue fields within
// fixed limits, never presenter notes or voice phrases. Shared by the Bell
// room and the Zoom and Meet apps.
import { cleanMode } from './modes';
import { cleanLook } from './look';
import { VARIANTS, cleanExtra } from './variants';
import { cleanIcon } from './iconSet';

export const KINDS = ['title', 'stat', 'flow', 'bars', 'orbit', 'cta'];
const MAX_PAGES = 40;

const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

// What guests receive: no presenter notes or voice phrases.
export function sanitizeDeck(raw) {
  const cues = (Array.isArray(raw?.cues) ? raw.cues : []).slice(0, MAX_PAGES).map((c, i) => {
    const cue = { id: s(c.id, 24) || `c${i}`, kind: KINDS.includes(c.kind) ? c.kind : 'title', eyebrow: s(c.eyebrow, 40), title: s(c.title, 90), body: s(c.body, 240), icon: cleanIcon(c.icon) };
    if (c.stat && Number.isFinite(c.stat.value)) cue.stat = { value: c.stat.value, prefix: s(c.stat.prefix, 4), suffix: s(c.stat.suffix, 6), label: s(c.stat.label, 80) };
    if (Array.isArray(c.steps)) cue.steps = c.steps.slice(0, 6).map((x) => s(x, 28));
    if (Array.isArray(c.stepIcons)) cue.stepIcons = c.stepIcons.slice(0, 6).map(cleanIcon);
    if (Array.isArray(c.chips)) cue.chips = c.chips.slice(0, 8).map((x) => s(x, 20));
    if (Array.isArray(c.chipIcons)) cue.chipIcons = c.chipIcons.slice(0, 8).map(cleanIcon);
    if (Array.isArray(c.items)) cue.items = c.items.slice(0, 6).map((b) => ({ label: s(b?.label, 20), value: Number(b?.value) || 0, display: s(b?.display, 12), accent: Boolean(b?.accent), badge: s(b?.badge, 24) }));
    if (s(c.button, 40)) cue.button = s(c.button, 40);
    const look = cleanLook(c.look);
    if (look) cue.look = look;
    if ((VARIANTS[cue.kind] || []).some((v) => v.id === c.variant && v.id !== 'default')) cue.variant = c.variant;
    const extra = cleanExtra(c.extra);
    if (extra) cue.extra = extra;
    return cue;
  });
  const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  const t = raw?.theme;
  const theme = t && hex(t.primary) ? { primary: hex(t.primary), accent: hex(t.accent) || hex(t.primary), secondary: hex(t.secondary) || hex(t.primary) } : null;
  const https = (v) => (typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v) ? v.slice(0, 500) : null);
  const c = raw?.collab;
  const collab = c && s(c.presenterName, 60) && s(c.prospectName, 80)
    ? { presenterName: s(c.presenterName, 60), prospectName: s(c.prospectName, 80), presenterPhoto: https(c.presenterPhoto), prospectLogo: https(c.prospectLogo), sellerName: s(c.sellerName, 40), sellerLogo: https(c.sellerLogo) }
    : null;
  return { title: s(raw?.title, 120), cal: raw?.cal === true, cues, theme, collab, mode: cleanMode(raw?.mode) || 'analytics' };
}
