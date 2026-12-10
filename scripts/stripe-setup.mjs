// Creates Bell Live's monthly prices in a Stripe account. Safe to run again: it
// leaves prices that already match alone. Run it yourself, so the key stays yours:
//   STRIPE_SECRET_KEY=... node scripts/stripe-setup.mjs
import Stripe from 'stripe';
import { PRICES } from '../server/plans.mjs';

const key = process.env.STRIPE_SECRET_KEY;
if (!key) { console.error('Set STRIPE_SECRET_KEY first.'); process.exit(1); }
const stripe = new Stripe(key);
console.log(key.includes('_test_') ? 'Stripe test mode' : 'Stripe LIVE mode');
for (const [lookup_key, { product, cents }] of Object.entries(PRICES)) {
  const { data: [now] } = await stripe.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 });
  if (now?.unit_amount === cents && now.recurring?.interval === 'month') { console.log(`ok       ${product}`); continue; }
  await stripe.prices.create({ currency: 'usd', unit_amount: cents, recurring: { interval: 'month' }, lookup_key, transfer_lookup_key: true, ...(now ? { product: now.product } : { product_data: { name: product } }) });
  console.log(`created  ${product}  $${(cents / 100).toFixed(2)} a month`);
}
