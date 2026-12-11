// A daily cap on AI requests per account, so no account (or a string of new ones)
// can run up the bill. Wraps an AI route; Bell's admins have no cap. If usage can't
// be counted, the request goes through.
import { createClient } from '@supabase/supabase-js';
import { accessFor, clock } from './access.mjs';
import { bearer, memberFromJwt } from './bell-token-core.mjs';

export const AI_PER_DAY = { limited: 5, trial: 60, plan: 200 };

export const withAiLimit = (handle, counts = () => true) => async (body, headers, cfg) => {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !counts(body)) return handle(body, headers, cfg);
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member) return [401, { error: 'Sign in required' }];
  const { why } = await accessFor(cfg, member.user, headers);
  if (why !== 'admin') {
    const limit = AI_PER_DAY[why] || AI_PER_DAY.trial;
    const db = createClient(cfg.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc('use_ai', { p_user: member.user.id, p_day: new Date(clock()).toISOString().slice(0, 10), p_limit: limit });
    if (error) console.error('AI use was not counted:', error.code || '', String(error.message).slice(0, 200));
    else if (data === false) return [429, { error: why === 'limited' ? `The free version includes ${limit} AI requests a day. Try again tomorrow, or pick a plan for more.` : 'You have used today’s AI requests. They start again tomorrow.' }];
  }
  return handle(body, headers, cfg);
};
