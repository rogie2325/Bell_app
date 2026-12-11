// Plans, paid with Stripe. A plan belongs to a workspace (a `teams` row); someone
// on their own gets one made for them at checkout. Card details are only ever typed on Stripe's
// own pages. The plan and seats change only when Stripe's signed message says
// the subscription did, never because the browser came back from checkout.
//
//   POST /api/billing  { action }
//     status -> what this member has, for the Plan tab and the countdown
//     the rest is for the workspace's owner, or someone not in one yet (checkout):
//     checkout {plan, seats} -> { url }   portal -> { url }   change {plan, seats}
//   POST /api/stripe-webhook              Stripe only (signature checked)
//
// Env: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET. Run scripts/stripe-setup.mjs once
// per Stripe account to create the prices.
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { accessFor, billingReady, clock, teamsOn } from './access.mjs';
import { aiUsed } from './ai-limit.mjs';
import { bearer, memberFromJwt, siteUrl } from './bell-token-core.mjs';
import { PLANS, seatsFor } from './plans.mjs';

const test = process.env.STRIPE_TEST_HOST ? { host: process.env.STRIPE_TEST_HOST, port: Number(process.env.STRIPE_TEST_PORT), protocol: 'http' } : {};
let client;
const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY, { ...test, maxNetworkRetries: 2, appInfo: { name: 'Bell Live' } }));
const service = (cfg) => createClient(cfg.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const stop = (message, status = 400) => Object.assign(new Error(message), { status, plain: true });
const need = ({ data, error }) => { if (error) throw error; return data; };
const LIVE = ['active', 'trialing', 'past_due']; // past_due: Stripe is retrying the card, so nobody is cut off mid-week
const PAID = ['solo', 'team', 'business'];
const allowed = (plan) => plan === 'solo' || teamsOn(); // more presenters need teams to be open

async function priceIds(items) {
  const keys = items.map((i) => i.key);
  const { data } = await stripe().prices.list({ lookup_keys: keys, active: true, limit: 10 });
  const by = new Map(data.map((p) => [p.lookup_key, p.id]));
  const missing = keys.find((k) => !by.has(k));
  if (missing) { console.error(`Stripe price ${missing} is missing. Run scripts/stripe-setup.mjs`); throw stop("Payments aren't set up yet.", 503); }
  return items.map((i) => ({ price: by.get(i.key), quantity: i.quantity }));
}

// What a subscription says about the plan: read from its own prices, not from us.
export function planOf(sub) {
  const q = {};
  for (const i of sub.items?.data || []) if (i.price?.lookup_key) q[i.price.lookup_key] = i.quantity || 0;
  if (q.bell_business) return { plan: 'business', seats: PLANS.business.included };
  if (q.bell_team) return { plan: 'team', seats: 2 + (q.bell_team_seat || 0) };
  if (q.bell_solo) return { plan: 'solo', seats: 1 };
  return null;
}

async function sync(db, sub) {
  const teamId = sub.metadata?.team_id;
  if (!teamId) return;
  const team = need(await db.from('teams').select('id, stripe_subscription_id').eq('id', teamId).maybeSingle());
  if (!team) return;
  // news about an old, replaced subscription must not touch the current one
  if (team.stripe_subscription_id && team.stripe_subscription_id !== sub.id && !LIVE.includes(sub.status)) return;
  // two checkouts finished from two tabs: keep the newer plan and stop the older, so nobody pays twice
  if (team.stripe_subscription_id && team.stripe_subscription_id !== sub.id) {
    const old = await stripe().subscriptions.retrieve(team.stripe_subscription_id).catch(() => null);
    if (old && LIVE.includes(old.status)) {
      if (old.created > sub.created) { await stripe().subscriptions.cancel(sub.id, { prorate: true, invoice_now: true }); return; }
      await stripe().subscriptions.cancel(old.id, { prorate: true, invoice_now: true });
    }
  }
  const now = LIVE.includes(sub.status) ? planOf(sub) : null;
  const end = sub.items?.data?.[0]?.current_period_end;
  need(await db.from('teams').update({
    plan: now?.plan || 'unpaid', seats: now?.seats || PLANS.unpaid.seats,
    stripe_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer?.id, stripe_subscription_id: sub.id,
    billing_status: sub.cancel_at_period_end && now ? 'ending' : sub.status, paid_until: end ? new Date(end * 1000).toISOString() : null,
  }).eq('id', teamId));
}

export async function handleStripeWebhook(raw, signature, cfg) {
  if (!billingReady()) return [503, { error: 'Not set up' }];
  let event;
  try { event = stripe().webhooks.constructEvent(raw, signature || '', process.env.STRIPE_WEBHOOK_SECRET); } catch { return [400, { error: 'Bad signature' }]; }
  const db = service(cfg);
  const id = event.type.startsWith('customer.subscription.') ? event.data.object.id : event.type === 'checkout.session.completed' ? event.data.object.subscription : null;
  if (!id) return [200, { ok: true }];
  const seen = need(await db.from('billing_events').select('id').eq('id', event.id).maybeSingle());
  if (seen) return [200, { ok: true }];
  // ask Stripe for the subscription as it is now, so late or repeated messages can't undo newer ones
  await sync(db, await stripe().subscriptions.retrieve(typeof id === 'string' ? id : id.id));
  need(await db.from('billing_events').insert({ id: event.id }));
  return [200, { ok: true }];
}

// Someone on their own: a workspace of one to hold their plan.
async function workspaceFor(db, { user, profile }) {
  const company = user.user_metadata?.bell_profile?.company;
  const name = String(company || profile?.display_name || 'My workspace').trim().slice(0, 80) || 'My workspace';
  const team = need(await db.from('teams').insert({ name, owner_id: user.id, plan: 'unpaid', seats: PLANS.unpaid.seats }).select('id').single());
  const joined = need(await db.rpc('team_join', { p_team: team.id, p_user: user.id, p_role: 'owner' }));
  if (joined === 'ok') return { team_id: team.id, role: 'owner' };
  // a second click got there first: use that one
  need(await db.from('teams').delete().eq('id', team.id));
  return need(await db.from('team_members').select('team_id, role').eq('user_id', user.id).maybeSingle());
}

export async function handleBilling(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  if (body?.action === 'status') {
    const { calls, why, team, trialEnds: ends, trialUsed, cookie } = await accessFor(cfg, member.user, headers);
    return [200, {
      ai: await aiUsed(cfg, member.user, why), calls, why, trialUsed: trialUsed || null, trialEnds: new Date(ends).toISOString(), ready: billingReady(), plans: PAID.filter(allowed),
      plan: team?.plan || 'unpaid', seats: team?.seats || 1, members: team?.members || 1, role: team?.role || 'owner', status: team?.billing_status || null, until: team?.paid_until || null,
    }, cookie ? { 'Set-Cookie': cookie } : {}];
  }
  if (!billingReady()) return [503, { error: "Payments aren't set up yet." }];
  const db = service(cfg);
  try {
    let mine = need(await db.from('team_members').select('team_id, role').eq('user_id', member.user.id).maybeSingle());
    if (!mine && body?.action === 'checkout' && PAID.includes(body.plan) && allowed(body.plan)) mine = await workspaceFor(db, member);
    if (!mine) throw stop('There is no plan to manage yet', 409);
    if (mine.role !== 'owner') throw stop('Only the team’s owner can change the plan', 403);
    const team = need(await db.from('teams').select('id, name, plan, stripe_customer_id, stripe_subscription_id, billing_status').eq('id', mine.team_id).single());
    const back = `${siteUrl(headers)}/demo?plan=1`;

    if (body?.action === 'portal') {
      if (!team.stripe_customer_id) throw stop('There is no plan to manage yet', 409);
      // the page made by scripts/stripe-setup.mjs; one made that way is never Stripe's default
      const { data: [page] } = await stripe().billingPortal.configurations.list({ active: true, limit: 1 });
      return [200, { url: (await stripe().billingPortal.sessions.create({ customer: team.stripe_customer_id, return_url: back, ...(page ? { configuration: page.id } : {}) })).url }];
    }

    const plan = body?.plan;
    if (!PAID.includes(plan) || !allowed(plan)) throw stop('Pick a plan');
    const seats = seatsFor(plan, body?.seats);
    const used = need(await db.from('team_members').select('user_id').eq('team_id', team.id)).length;
    if (used > seats) throw stop(`Your team has ${used} people and that plan covers ${seats}. Remove some people or pick a bigger plan.`, 409);
    const items = await priceIds(PLANS[plan].items(seats));
    const current = team.stripe_subscription_id && LIVE.concat('ending').includes(team.billing_status);

    if (body.action === 'checkout') {
      if (current) throw stop('You already have a plan. Change it instead.', 409);
      // picking a plan early keeps the rest of the trial (Stripe needs two days' notice)
      const { trialEnds: ends } = await accessFor(cfg, member.user, headers);
      const rest = ends - clock() > 49 * 3600 * 1000 ? { trial_end: Math.floor(ends / 1000) } : {};
      const session = await stripe().checkout.sessions.create({
        mode: 'subscription', line_items: items, allow_promotion_codes: true, client_reference_id: team.id,
        ...(team.stripe_customer_id ? { customer: team.stripe_customer_id } : { customer_email: member.user.email }),
        subscription_data: { metadata: { team_id: team.id }, ...rest }, metadata: { team_id: team.id },
        success_url: `${back}&paid=1`, cancel_url: back,
      }, { idempotencyKey: `co-${team.id}-${team.stripe_customer_id || 'new'}-${plan}-${seats}-${rest.trial_end || 0}-${Math.floor(Date.now() / 600000)}` });
      return [200, { url: session.url }];
    }

    if (body.action === 'change') {
      if (!current) throw stop('Start a plan first', 409);
      const sub = await stripe().subscriptions.retrieve(team.stripe_subscription_id);
      const old = new Map(sub.items.data.map((i) => [i.price.id, i]));
      const next = items.map((i) => (old.has(i.price) ? { id: old.get(i.price).id, quantity: i.quantity } : i));
      const gone = sub.items.data.filter((i) => !items.some((n) => n.price === i.price.id)).map((i) => ({ id: i.id, deleted: true }));
      // Stripe charges or credits the difference for the rest of the month; a refused card leaves the plan as it was
      const updated = await stripe().subscriptions.update(sub.id, { items: [...next, ...gone], proration_behavior: 'always_invoice', payment_behavior: 'error_if_incomplete', cancel_at_period_end: false });
      await sync(db, updated);
      return [200, { ok: true }];
    }
    throw stop('Something went wrong. Try again.');
  } catch (error) {
    if (error.plain) return [error.status, { error: error.message }];
    if (error.type === 'StripeCardError') return [402, { error: error.message || 'Your card was declined.' }];
    console.error('Billing error', error.type || error.code || '', String(error.message).slice(0, 200));
    return [502, { error: 'The payment service could not be reached. You have not been charged.' }];
  }
}
