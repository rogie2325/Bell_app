// Starting values for library looks, and the label on the button that opens a look's fields.
import { variantOf } from '../presentation/variants';

// Plans read from the cue's words and the closer's notes, like "Start at $899
// a month ... Growth at $1,699": a capitalised name shortly before a price.
// The most expensive plan found is marked recommended when there are two or more.
function seedPricing(cue) {
  const text = `${cue.notes || ''} ${cue.body || ''} ${cue.title || ''}`;
  const plans = [];
  let currency = '$';
  for (const m of text.matchAll(/\b([A-Z][A-Za-z]{2,14})\b(?:\s+(?:at|for|is|plan|costs?|from))*\s*[:,-]?\s*([$€£])\s?(\d[\d,]*(?:\.\d+)?)/g)) {
    const name = m[1];
    if (['The', 'Plus', 'And', 'But', 'Our', 'Your', 'Only', 'Just', 'About', 'Setup'].includes(name) || plans.some((p) => p.plan === name)) continue;
    currency = m[2];
    plans.push({ plan: name, price: Number(m[3].replace(/,/g, '')), features: [] });
    if (plans.length === 3) break;
  }
  const period = /\b(per year|a year|annual|yearly)\b/i.test(text) ? 'year' : 'month';
  if (!plans.length) {
    const m = text.match(/([$€£])\s?(\d[\d,]*(?:\.\d+)?)/);
    return { currency: m?.[1] || '$', period, plans: [{ plan: 'Growth', price: m ? Number(m[2].replace(/,/g, '')) : 499, features: [] }] };
  }
  if (plans.length > 1) {
    const top = plans.reduce((a, b) => (b.price > a.price ? b : a));
    top.featured = true;
  }
  return { currency, period, plans };
}

// Starting values when a look needs fields the cue does not have yet.
export function seedExtra(variant, cue) {
  if (variant === 'pricing') return seedPricing(cue);
  if (variant === 'booking') {
    const out = [];
    const d = new Date();
    const hours = ['10:00', '14:00', '11:30'];
    while (out.length < 3) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() === 0 || d.getDay() === 6) continue;
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${hours[out.length]}`;
      out.push(iso);
    }
    return { slots: out, length: 30 };
  }
  if (variant === 'timeline') return { unit: 'week' };
  if (variant === 'compare') return { from: Math.round((Number(cue.stat?.value) || 100) / 4) };
  return null;
}

// The label on the button that opens a look's fields.
export function editLabel(cue) {
  const v = variantOf(cue);
  if (cue.kind === 'stat') return v === 'compare' ? 'Edit the numbers' : 'Edit the number';
  if (cue.kind === 'flow') return 'Edit the steps';
  if (cue.kind === 'bars') return 'Edit the bars';
  if (cue.kind === 'orbit') return 'Edit what it connects to';
  if (cue.kind === 'cta') return v === 'pricing' ? 'Edit the pricing card' : v === 'booking' ? 'Edit the times' : 'Edit the button';
  return '';
}

// The cue's settings for a look, starting from that look's seed when the cue
// has none of its fields yet (it may still hold another look's settings).
const OWN = { pricing: ['plans', 'price', 'plan'], booking: ['slots'], timeline: ['unit'], compare: ['from'] };
export function extraFor(variant, cue) {
  const x = cue.extra || {};
  const own = OWN[variant];
  if (!own) return cue.extra || null;
  if (own.some((k) => x[k] !== undefined)) return x;
  return { ...x, ...(seedExtra(variant, cue) || {}) };
}
