// Who may hold live calls: anyone in their free trial (server/plans.mjs), on a plan
// (their own or their team's), and Bell's admins. Everyone else has the limited
// free version: build, edit and keep presentations. Guests never need a plan.
//
// Nobody is locked out unless they could actually pay: while Stripe is not
// connected, or if the plan can't be read, calls stay open.
import { createClient } from '@supabase/supabase-js';
import { PLANS, trialEnds } from './plans.mjs';
import { trialFor } from './trials.mjs';

export const billingReady = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);
// tests can stand on either side of a trial's end
export const clock = () => (process.env.BELL_TEST_NOW ? Date.parse(process.env.BELL_TEST_NOW) : Date.now());
// Teams need their tables (supabase/migrations) in place first. Until BELL_TEAMS=on
// the studio behaves as if teams did not exist.
export const teamsOn = () => process.env.BELL_TEAMS === 'on';

const admins = () => (process.env.BELL_ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const isAdmin = (email) => Boolean(email) && admins().includes(email.toLowerCase());
export const confirmedAdmin = (user) => Boolean(user?.email_confirmed_at) && isAdmin(user.email);
const service = (cfg) => createClient(cfg.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const need = ({ data, error }) => { if (error) throw error; return data; };
// without the service key there is nowhere to keep trials, so it goes by the sign-up date
const claim = (cfg, user, headers) => (process.env.SUPABASE_SERVICE_ROLE_KEY ? trialFor(service(cfg), cfg, user, headers) : { ends: trialEnds(user.created_at), used: null, cookie: null });
const PAYS = (plan) => Boolean(PLANS[plan]?.base) || plan === 'enterprise';

// { calls, why, team, trialEnds, trialUsed, cookie }: `team` is the member's workspace
// row with their role, if any; for the rest see trialFor.
export async function accessFor(cfg, user, headers) {
  if (confirmedAdmin(user)) return { calls: true, why: 'admin', team: null, trialEnds: trialEnds(user.created_at) };
  const { ends, used, cookie } = await claim(cfg, user, headers);
  const base = { trialEnds: ends, trialUsed: used, cookie, team: null };
  const trial = clock() < ends;
  const without = trial ? { calls: true, why: 'trial' } : { calls: false, why: 'limited' };
  if (!billingReady()) return { ...base, calls: true, why: trial ? 'trial' : 'not_open' };
  try {
    const db = service(cfg);
    const mine = need(await db.from('team_members').select('team_id, role').eq('user_id', user.id).maybeSingle());
    if (!mine) return { ...base, ...without };
    const team = need(await db.from('teams').select('id, plan, seats, owner_id, billing_status, paid_until').eq('id', mine.team_id).single());
    const members = need(await db.from('team_members').select('user_id').eq('team_id', team.id)).length;
    const out = { ...base, team: { ...team, role: mine.role, members } };
    if (PAYS(team.plan)) return { ...out, calls: true, why: 'plan' };
    // a team on the preview plan has no calls of its own, unless a Bell admin owns it
    if (team.plan === 'preview') {
      const { user: owner } = need(await db.auth.admin.getUserById(team.owner_id));
      if (confirmedAdmin(owner)) return { ...out, calls: true, why: 'plan' };
    }
    return { ...out, ...without };
  } catch (error) {
    console.error('Plan check failed, so the call was allowed:', error.code || '', String(error.message).slice(0, 200));
    return { ...base, calls: true, why: trial ? 'trial' : 'unknown' };
  }
}

// null when they may host, or the [status, body] to answer with.
export async function callsNeedPlan(cfg, user, headers) {
  const { calls } = await accessFor(cfg, user, headers);
  return calls ? null : [402, { error: 'Live calls need a plan. Your presentations stay yours to open and edit.', code: 'plan_required' }];
}
