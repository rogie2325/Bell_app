// The example deck shown on the landing: a fictional seller (Acme) pitching a
// fictional prospect (Northwind Roofing, Dana Ortiz, the studio's own sample).
// Every number here belongs to that fictional deck, never to Bell. This file
// must stay free of slide imports so the hero chunk never pulls in Remotion.

const pad = (n) => String(n).padStart(2, '0');

// The next `count` weekdays after today (never today, never a weekend).
export function nextWeekdays(count, from = new Date()) {
  const out = [];
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (out.length < count) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) out.push(new Date(d));
  }
  return out;
}

// The most recent `count` weekdays before today, newest first.
export function prevWeekdays(count, from = new Date()) {
  const out = [];
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  while (out.length < count) {
    d.setDate(d.getDate() - 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) out.push(new Date(d));
  }
  return out;
}

export const isoLocal = (d, hhmm) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${hhmm}`;

export const theme = { primary: '#7c3aed', accent: '#06b6d4', secondary: '#8b5cf6' };
export const collab = { presenterName: 'Alex', prospectName: 'Northwind Roofing', sellerName: 'Acme' };
export const chrome = { roomTitle: 'Acme for Northwind Roofing', count: 2, presenterName: 'Alex', guestName: 'Dana', guestInitials: 'DO' };

// next three weekdays from today at 10:00, 14:00 and 11:30, computed at runtime
// so the slots never show past dates
export const slotDays = nextWeekdays(3);
export const slots = slotDays.map((d, i) => isoLocal(d, ['10:00', '14:00', '11:30'][i]));

export const cues = [
  { id: 't', kind: 'title', eyebrow: 'Northwind Roofing', title: 'A deck built for Dana', body: 'Written from Acme\'s material and what Northwind needs, then presented live.', icon: 'Sparkles' },
  { id: 'f', kind: 'flow', eyebrow: 'How it works', title: 'From first message to booked inspection', steps: ['Find the lead', 'Write the message', 'Follow up', 'Book the inspection'], stepIcons: ['Users', 'FileText', 'Mail', 'CalendarCheck'], icon: 'Workflow' },
  { id: 'o', kind: 'orbit', eyebrow: 'Northwind Roofing', title: 'Everything in one call', chips: ['Your deck', 'Live votes', 'Booking', 'Voice cues', 'Notes', 'Results'], chipIcons: ['Sparkles', 'BarChart3', 'CalendarCheck', 'Mic', 'FileText', 'Link'], icon: 'Link' },
  { id: 'p', kind: 'cta', variant: 'pricing', eyebrow: 'Plans', title: 'Pick the plan that fits Northwind', extra: { currency: '$', period: 'month', plans: [
    { plan: 'Pilot', price: 500, terms: 'Two weeks, then monthly', features: ['One territory', 'Weekly report'] },
    { plan: 'Growth', price: 1500, terms: 'Monthly, cancel anytime', features: ['Three territories', 'Weekly report', 'CRM sync'], featured: true },
    { plan: 'Scale', price: 3000, terms: 'Monthly, cancel anytime', features: ['Every territory', 'Daily report', 'CRM sync'] },
  ] }, icon: 'BarChart3' },
  { id: 'b', kind: 'cta', variant: 'booking', eyebrow: 'Next step', title: 'Pick a time for the kickoff', body: 'Thirty minutes with the Acme team.', extra: { slots, length: 30 }, icon: 'CalendarCheck' },
];

export const CUE = Object.fromEntries(cues.map((c, i) => [c.id, { cue: c, index: i }]));
export const outline = cues.map((c) => ({ kind: c.kind, eyebrow: c.eyebrow, title: c.title }));

// Props for ModeSlide. `call` draws the room chrome inside the composition.
export function slideProps(id, { call = false, live = null } = {}) {
  const { cue, index } = CUE[id];
  return {
    cue: live ? { ...cue, live } : cue,
    mode: 'creativity', theme, collab, index, total: cues.length, outline,
    ...(call ? { layout: 'call', chrome } : {}),
  };
}

// "Wednesday, 2:00 PM" for the slot Dana books (slot 1).
export const bookedLabel = (() => {
  const d = slotDays[1];
  return `${d.toLocaleDateString('en-US', { weekday: 'long' })}, 2:00 PM`;
})();
