// What Bell Live costs, in US dollars a month. People who present need a seat;
// guests never do. Checkout is not connected yet, so a plan is set by hand
// (teams.plan and teams.seats) and new teams start on the free preview.
export const PLANS = {
  preview: { name: 'Preview', seats: 10 },
  solo: { name: 'Solo', base: 10.99, included: 1, max: 1 },
  team: { name: 'Team', base: 25, included: 2, extra: 10, max: 10 },
  business: { name: 'Business', base: 300, included: 30, max: 30 },
  enterprise: { name: 'Enterprise' },
};
// The monthly price for a number of presenters, or null where it is agreed by hand.
export function monthly(plan, seats) {
  const p = PLANS[plan];
  if (!p?.base || seats > p.max) return null;
  return Math.round((p.base + Math.max(0, seats - p.included) * (p.extra || 0)) * 100) / 100;
}
