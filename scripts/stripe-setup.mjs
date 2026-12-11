// Gets a Stripe account ready for Bell Live: the monthly prices, the page where
// members manage their card, and the webhook that tells Bell who has paid (its
// secret goes straight into Vercel). Safe to run again. Run it yourself, in your
// own Terminal, so the key stays yours; it is never shown or saved to a file:
//   node scripts/stripe-setup.mjs
import { spawnSync } from 'node:child_process';
import readline from 'node:readline';
import Stripe from 'stripe';
import { PRICES } from '../server/plans.mjs';

const SITE = 'https://bell-live.app';
const HOOK = `${SITE}/api/stripe-webhook`;
const EVENTS = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted'];

const ask = (question, hidden) => new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  if (hidden) rl._writeToOutput = () => {};
});

const key = process.env.STRIPE_SECRET_KEY || await ask('Paste the Bell Live Stripe secret key (nothing will show), then press Return: ', true);
if (!/^(sk|rk)_(live|test)_/.test(key)) { console.error('That is not a Stripe secret key. It starts with sk_live_ or sk_test_.'); process.exit(1); }
const stripe = new Stripe(key);
const account = await stripe.accounts.retrieve();
const name = account.settings?.dashboard?.display_name || account.business_profile?.name || account.id;
console.log(`\nAccount: ${name} (${key.includes('_test_') ? 'TEST' : 'LIVE'})`);
console.log(`On bank statements: ${account.settings?.payments?.statement_descriptor || 'not set yet'}`);
if (!account.charges_enabled) console.log('Note: Stripe is not letting this account take payments yet. Finish its setup in the dashboard.');
if ((await ask('Is this the Bell Live account? Type yes to go on: ')).toLowerCase() !== 'yes') { console.log('Stopped. Nothing was changed.'); process.exit(0); }

for (const [lookup_key, { product, cents }] of Object.entries(PRICES)) {
  const { data: [now] } = await stripe.prices.list({ lookup_keys: [lookup_key], active: true, limit: 1 });
  if (now?.unit_amount === cents && now.recurring?.interval === 'month') { console.log(`ok       ${product}`); continue; }
  await stripe.prices.create({ currency: 'usd', unit_amount: cents, recurring: { interval: 'month' }, lookup_key, transfer_lookup_key: true, ...(now ? { product: now.product } : { product_data: { name: product } }) });
  console.log(`created  ${product}  $${(cents / 100).toFixed(2)} a month`);
}

// Changing plan happens in Bell, so seats stay right; Stripe's page does the rest.
if (!(await stripe.billingPortal.configurations.list({ active: true, limit: 1 })).data.length) {
  await stripe.billingPortal.configurations.create({
    business_profile: { headline: 'Bell Live' }, default_return_url: `${SITE}/demo?plan=1`,
    features: { payment_method_update: { enabled: true }, invoice_history: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' } },
  });
  console.log('created  the page for cards, receipts and cancelling');
}

// A webhook's secret is only shown when it is made, so an earlier one is switched off.
const old = (await stripe.webhookEndpoints.list({ limit: 100 })).data.filter((w) => w.url === HOOK);
const hook = await stripe.webhookEndpoints.create({ url: HOOK, enabled_events: EVENTS, description: 'Bell Live plans' });
const off = (w) => stripe.webhookEndpoints.update(w.id, { disabled: true });
const put = (k, v) => spawnSync('npx', ['vercel', 'env', 'add', k, 'production', '--force'], { input: v, stdio: ['pipe', 'ignore', 'pipe'] });
const failed = [['STRIPE_WEBHOOK_SECRET', hook.secret], ['STRIPE_SECRET_KEY', key]].filter(([k, v]) => put(k, v).status !== 0).map(([k]) => k);
if (failed.length) {
  await off(hook);
  console.error(`\nVercel did not accept ${failed.join(' and ')}. Run "npx vercel login", then run this again.`);
  process.exit(1);
}
for (const w of old) await off(w);
console.log('created  the webhook, and saved both Stripe secrets in Vercel');
console.log('\nDone. Tell Claude "Stripe is ready" so the site can be redeployed with it.');
