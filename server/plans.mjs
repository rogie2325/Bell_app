// What Bell Live costs, in US dollars a month. People who present need a seat;
// guests never do. `items` is how a plan is put together in Stripe, by the
// lookup keys scripts/stripe-setup.mjs creates.
// Bell Live is free for everyone until this day (midnight in New York); paid plans start then.
export const PAID_FROM = '2027-02-23T05:00:00Z';
export const isFree = (now = Date.now()) => now < Date.parse(PAID_FROM);

export const PLANS = {
  unpaid: { name: 'No plan', seats: 1 },
  preview: { name: 'Preview', seats: 10 },
  solo: { name: 'Solo', base: 10.99, included: 1, max: 1, items: () => [{ key: 'bell_solo', quantity: 1 }] },
  team: { name: 'Team', base: 25, included: 2, extra: 10, max: 10, items: (n) => [{ key: 'bell_team', quantity: 1 }, ...(n > 2 ? [{ key: 'bell_team_seat', quantity: n - 2 }] : [])] },
  business: { name: 'Business', base: 300, included: 30, max: 30, items: () => [{ key: 'bell_business', quantity: 1 }] },
  enterprise: { name: 'Enterprise' },
};
export const PRICES = {
  bell_solo: { product: 'Bell Live Solo', cents: 1099 },
  bell_team: { product: 'Bell Live Team, first 2 presenters', cents: 2500 },
  bell_team_seat: { product: 'Bell Live Team, extra presenter', cents: 1000 },
  bell_business: { product: 'Bell Live Business, up to 30 presenters', cents: 30000 },
};
// Seats a plan gives for the number asked for: Team is by the person, the others are fixed.
export const seatsFor = (plan, asked) => (plan === 'team' ? Math.max(2, Math.min(10, Math.floor(Number(asked)) || 2)) : PLANS[plan]?.included || 1);
// The monthly price for a number of presenters, or null where it is agreed by hand.
export function monthly(plan, seats) {
  const p = PLANS[plan];
  if (!p?.base || seats > p.max) return null;
  return Math.round((p.base + Math.max(0, seats - p.included) * (p.extra || 0)) * 100) / 100;
}
