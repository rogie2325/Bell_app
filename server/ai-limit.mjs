// A monthly AI allowance per account, counted in cents of what each request really
// cost, so a $5 seat can't cost more than it brings in. Wraps an AI route; Bell's
// admins have no limit. If usage can't be counted, the request goes through.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createClient } from '@supabase/supabase-js';
import { accessFor, clock } from './access.mjs';
import { bearer, memberFromJwt } from './bell-token-core.mjs';

export const AI_CENTS = { limited: 30, trial: 150, plan: 250 };

// Claude Opus 5.5, dollars per million tokens, and a web search. A model added later
// with other prices needs its own line here.
const PRICE = { input: 4, output: 20, write: 5, read: 0.2, search: 0.01 };
const dollars = (u) => ((u.input_tokens || 0) * PRICE.input + (u.output_tokens || 0) * PRICE.output
  + (u.cache_creation_input_tokens || 0) * PRICE.write + (u.cache_read_input_tokens || 0) * PRICE.read) / 1e6
  + (u.server_tool_use?.web_search_requests || 0) * PRICE.search;

const serviceDb = (cfg) => createClient(cfg.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const thisMonth = () => `${new Date(clock()).toISOString().slice(0, 7)}-01`;
const limitFor = (why) => AI_CENTS[why] || AI_CENTS.trial;

// For the Plan tab: the share of this month's allowance used. null: no limit, or not known.
export async function aiUsed(cfg, user, why) {
  if (why === 'admin' || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const { data, error } = await serviceDb(cfg).from('ai_usage').select('cents').eq('user_id', user.id).eq('month', thisMonth()).maybeSingle();
  return error ? null : Math.min(100, Math.round((Number(data?.cents || 0) / limitFor(why)) * 100));
}

const meter = new AsyncLocalStorage();
// Given to every Anthropic client: adds each answer's cost to the request it belongs to.
export const meteredFetch = async (url, init) => {
  const res = await fetch(url, init);
  const now = meter.getStore();
  if (now && res.ok && (res.headers.get('content-type') || '').includes('json')) {
    const { usage } = await res.clone().json().catch(() => ({}));
    if (usage) now.spent += dollars(usage);
  }
  return res;
};

// `about`: cents set aside before the request starts, settled to the real cost after.
// It is what keeps many requests sent at once inside the allowance.
export const withAiLimit = (handle, about, counts = () => true) => async (body, headers, cfg) => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !counts(body)) return handle(body, headers, cfg);
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member) return [401, { error: 'Sign in required' }];
  const { why } = await accessFor(cfg, member.user, headers);
  if (why === 'admin') return handle(body, headers, cfg);

  const db = serviceDb(cfg);
  const month = thisMonth();
  const count = async (cents, limit) => {
    const { data, error } = await db.rpc('use_ai', { p_user: member.user.id, p_month: month, p_cents: cents, p_limit: limit });
    if (error) console.error('AI use was not counted:', error.code || '', String(error.message).slice(0, 200));
    return error ? null : data;
  };
  const held = await count(about, limitFor(why));
  if (held === false) {
    return [429, { error: why === 'limited' ? 'You have used the free version’s AI for this month. Pick a plan for more, or keep editing by hand.'
      : why === 'trial' ? 'You have used your trial’s AI. You can keep editing by hand, and calls still work.' : 'You have used this month’s AI. It starts again on the 1st, and you can keep editing by hand.' }];
  }
  const store = { spent: 0 };
  try {
    return await meter.run(store, () => handle(body, headers, cfg));
  } finally {
    if (held) await count(Math.round(store.spent * 10000) / 100 - about, null);
  }
};
