// The style library: for each slide type, the looks a presenter can pick
// besides the template's own ("default"), and the extra fields some of them
// use. Plain data so the studio, the room (which sanitizes what guests get)
// and the slides share one definition.
import { SCENE_IDS } from '../slides/bell/scenes.js';

export const VARIANTS = {
  title: [
    { id: 'default', label: 'Template' },
    { id: 'statement', label: 'Statement' },
    { id: 'quote', label: 'Quote' },
    // a page of an uploaded presentation; it comes with the upload, so it is never offered as a style
    { id: 'page', label: 'Uploaded slide', own: true },
  ],
  stat: [
    { id: 'default', label: 'Template' },
    { id: 'ring', label: 'Progress ring' },
    { id: 'compare', label: 'Before and after' },
  ],
  flow: [
    { id: 'default', label: 'Template' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'checklist', label: 'Checklist' },
  ],
  bars: [
    { id: 'default', label: 'Template' },
    { id: 'hbars', label: 'Horizontal bars' },
    { id: 'donut', label: 'Donut' },
  ],
  orbit: [
    { id: 'default', label: 'Template' },
    { id: 'grid', label: 'Logo grid' },
  ],
  cta: [
    { id: 'default', label: 'Template' },
    { id: 'pricing', label: 'Pricing card' },
    { id: 'booking', label: 'Book a time' },
  ],
};

export const variantOf = (cue) => ((VARIANTS[cue?.kind] || []).some((v) => v.id === cue?.variant) ? cue.variant : 'default');

export const TIME_UNITS = [
  { id: 'step', label: 'Step 1, 2, 3' },
  { id: 'day', label: 'Day 1, 2, 3' },
  { id: 'week', label: 'Week 1, 2, 3' },
  { id: 'month', label: 'Month 1, 2, 3' },
  { id: 'phase', label: 'Phase 1, 2, 3' },
];
export const PERIODS = [
  { id: 'month', label: 'per month' },
  { id: 'year', label: 'per year' },
  { id: 'once', label: 'one time' },
];
export const CURRENCIES = ['$', '€', '£', ''];
export const MEETING_LENGTHS = [15, 30, 45, 60];

const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const num = (v, lo, hi) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.max(lo, Math.min(hi, Number(v))) : null);
const oneOf = (v, list) => (list.includes(v) ? v : null);

// Extra fields for the library styles, cleaned (anything unknown is dropped).
export function cleanExtra(x) {
  if (!x || typeof x !== 'object') return null;
  const out = {};
  const from = num(x.from, -1e9, 1e9);
  if (from !== null) out.from = from;
  const unit = oneOf(x.unit, TIME_UNITS.map((u) => u.id));
  if (unit) out.unit = unit;
  if (str(x.plan, 40)) out.plan = str(x.plan, 40);
  if (str(x.terms, 70)) out.terms = str(x.terms, 70);
  const price = num(x.price, 0, 1e7);
  if (price !== null) out.price = price;
  if (typeof x.currency === 'string' && CURRENCIES.includes(x.currency)) out.currency = x.currency;
  const period = oneOf(x.period, PERIODS.map((p) => p.id));
  if (period) out.period = period;
  if (Array.isArray(x.features)) {
    const f = x.features.map((s) => str(s, 60)).filter(Boolean).slice(0, 5);
    if (f.length) out.features = f;
  }
  // several plans side by side (the single plan fields above stay for one card)
  if (Array.isArray(x.plans)) {
    const plans = x.plans.slice(0, 3).map((p) => {
      const o = { plan: str(p?.plan, 40) || 'Plan', price: num(p?.price, 0, 1e7) ?? 0 };
      if (Array.isArray(p?.features)) {
        const f = p.features.map((v) => str(v, 60)).filter(Boolean).slice(0, 5);
        if (f.length) o.features = f;
      }
      if (str(p?.terms, 70)) o.terms = str(p.terms, 70);
      if (p?.featured === true) o.featured = true;
      return o;
    });
    if (plans.length) out.plans = plans;
  }
  if (Array.isArray(x.slots)) {
    const s = x.slots.map((v) => str(v, 20)).filter((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)).slice(0, 3);
    if (s.length) out.slots = s;
  }
  if (/^https:\/\/[^\s"'<>]{1,490}$/.test(x.page || '')) out.page = x.page;
  const ratio = num(x.ratio, 0.4, 3);
  if (ratio !== null && out.page) out.ratio = ratio;
  // what moves on an uploaded slide: the page without its pieces, and where they go
  // ([x, y, w, h] in thousandths). An empty list: checked, and nothing to separate.
  if (out.page && Array.isArray(x.pieces)) {
    out.pieces = x.pieces.slice(0, 14).map((p) => (Array.isArray(p) ? p.slice(0, 4).map((v) => num(v, 0, 1000)) : [])).filter((p) => p.length === 4 && p.every((v) => v !== null));
    if (/^https:\/\/[^\s"'<>]{1,490}$/.test(x.bare || '')) out.bare = x.bare;
  }
  if (/^[A-Z][A-Za-z0-9+:-]{1,7}$/.test(x.zone || '')) out.zone = x.zone;
  const scene = oneOf(x.scene, SCENE_IDS);
  if (scene) out.scene = scene;
  const length = oneOf(Number(x.length), MEETING_LENGTHS);
  if (length) out.length = length;
  return Object.keys(out).length ? out : null;
}

// Starter content when a cue switches to a type it has no data for, so the
// slide changes at once instead of falling back to a plain title.
export function seedFor(kind, cue) {
  const text = `${cue.title || ''} ${cue.body || ''}`;
  if (kind === 'stat' && !Number.isFinite(Number(cue.stat?.value))) {
    const m = text.match(/([$€£])?\s?(\d[\d,]*(?:\.\d+)?)\s?(%|x)?/);
    const value = m ? Number(m[2].replace(/,/g, '')) : 100;
    return { stat: { value, prefix: m?.[1] || '', suffix: m?.[3] || (m ? '' : '%'), label: (cue.body || cue.eyebrow || 'What it measures').slice(0, 80) } };
  }
  if (kind === 'flow' && !cue.steps?.length) {
    const parts = String(cue.body || '').split(/(?<=[.?!])\s+|,\s+/).map((s) => s.replace(/[.?!]+$/, '').trim()).filter((s) => s.length > 2).slice(0, 4);
    const list = parts.length >= 2 ? parts : ['Discover', 'Plan', 'Launch'];
    return { steps: list.map((s) => (s.length > 28 ? `${s.slice(0, 27).trim()}…` : s)) };
  }
  if (kind === 'bars' && !cue.items?.length) {
    return { items: [{ label: 'Before', value: 1, display: '1', accent: false, badge: '' }, { label: 'After', value: 3, display: '3', accent: true, badge: '' }] };
  }
  if (kind === 'orbit' && !cue.chips?.length) {
    return { chips: ['Website', 'Email', 'Calendar', 'CRM'] };
  }
  return {};
}
