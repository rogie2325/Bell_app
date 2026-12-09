// Invitations to Bell Live. An admin invites people by email; Supabase sends
// the branded invite (the "Invite user" email template, through the project's
// own mail provider). Public sign-up is open as well; to make an invitation
// the only way in, switch sign-up off in Supabase and set VITE_INVITE_ONLY=true.
//
//   POST /api/invites  member only, Authorization: Bearer <supabase jwt>
//     { action: 'status' }                    -> { admin, configured, limits }
//     { action: 'list' }                      -> { invites, sentToday }        admin
//     { action: 'send', emails, note }        -> { results }                   admin
//     { action: 'resend', id }                -> { ok }                        admin
//     { action: 'revoke', id }                -> { ok }                        admin
//
// Env: SUPABASE_SERVICE_ROLE_KEY (required to send), BELL_ADMIN_EMAILS (comma
// list of who may invite), BELL_SITE_URL (where invite links land; defaults to
// the request's origin), BELL_INVITES_PER_DAY (default 60).
import { createClient } from '@supabase/supabase-js';
import { bearer, memberFromJwt } from './bell-token-core.mjs';

const MAX_PER_SEND = 20;
const perDay = () => Math.max(1, Number(process.env.BELL_INVITES_PER_DAY) || 60);
const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const adminEmails = () => (process.env.BELL_ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;

const fail = (status, error) => [status, { error }];

function siteUrl(headers) {
  const fixed = (process.env.BELL_SITE_URL || '').replace(/\/$/, '');
  if (/^https?:\/\//.test(fixed)) return fixed;
  const origin = headers?.origin || '';
  return /^https?:\/\/[^\s/]+$/.test(origin) ? origin : 'https://bell-live.app';
}

function adminClient(cfg) {
  return createClient(cfg.supabaseUrl, serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}

// everyone who was ever invited (a few hundred at most: five pages of 200)
async function invitedUsers(admin) {
  const out = [];
  for (let page = 1; page <= 5; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    out.push(...data.users);
    if (data.users.length < 200) break;
  }
  return out.filter((u) => u.invited_at);
}

const joined = (u) => Boolean(u.last_sign_in_at || u.email_confirmed_at);
const toRow = (u) => ({
  id: u.id,
  email: u.email,
  invitedAt: u.invited_at,
  joined: joined(u),
  invitedBy: typeof u.user_metadata?.invited_by_name === 'string' ? u.user_metadata.invited_by_name : '',
});
const sentSince = (users, ms) => users.filter((u) => Date.parse(u.invited_at) > Date.now() - ms).length;

const plain = (error) => {
  const msg = String(error?.message || error || '');
  if (/already (been )?registered|already exists/i.test(msg)) return 'Already has an account';
  if (/rate limit/i.test(msg) || error?.status === 429) return 'The mail limit for this hour is used up. Try again later.';
  if (/invalid.*email|email.*invalid/i.test(msg)) return "That address doesn't look right";
  return 'Could not send this one';
};

async function invite(admin, email, { site, by, note }) {
  const { error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${site}/demo`,
    data: { invited_by_name: by, invite_note: note },
  });
  if (error) throw error;
}

export async function handleInvites(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member) return fail(401, 'Sign in required');
  const isAdmin = adminEmails().includes(String(member.user.email || '').toLowerCase());
  const configured = Boolean(serviceKey());
  const action = body?.action;

  if (action === 'status') {
    return [200, isAdmin ? { admin: true, configured, limits: { perSend: MAX_PER_SEND, perDay: perDay() } } : { admin: false }];
  }
  if (!isAdmin) return fail(403, 'Only the owner can invite people');
  if (!configured) return fail(503, "Invitations aren't set up yet.");

  const admin = adminClient(cfg);
  const by = String(member.profile?.display_name || '').slice(0, 60);

  if (action === 'list') {
    const users = await invitedUsers(admin);
    users.sort((a, b) => Date.parse(b.invited_at) - Date.parse(a.invited_at));
    return [200, { invites: users.map(toRow), sentToday: sentSince(users, 24 * 3600 * 1000) }];
  }

  if (action === 'send') {
    const emails = [...new Set((Array.isArray(body?.emails) ? body.emails : [])
      .map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))];
    if (!emails.length) return fail(400, 'Add at least one email address');
    if (emails.length > MAX_PER_SEND) return fail(400, `Send up to ${MAX_PER_SEND} at a time`);
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 280) : '';
    const left = perDay() - sentSince(await invitedUsers(admin), 24 * 3600 * 1000);
    if (left <= 0) return fail(429, `Today's limit of ${perDay()} invitations is used up. Try again tomorrow.`);
    const site = siteUrl(headers);
    const results = [];
    let stopped = false;
    for (const [i, email] of emails.entries()) {
      if (!EMAIL_RE.test(email)) { results.push({ email, ok: false, error: "That address doesn't look right" }); continue; }
      if (stopped) { results.push({ email, ok: false, error: 'Not sent: the mail limit was reached' }); continue; }
      if (i >= left) { results.push({ email, ok: false, error: "Not sent: today's limit was reached" }); continue; }
      try {
        await invite(admin, email, { site, by, note });
        results.push({ email, ok: true });
      } catch (error) {
        const message = plain(error);
        if (/mail limit/.test(message)) stopped = true;
        else if (message === 'Could not send this one') console.error('Invite failed:', error?.status, String(error?.message || '').slice(0, 200));
        results.push({ email, ok: false, error: message });
      }
    }
    return [200, { results }];
  }

  if (action === 'resend' || action === 'revoke') {
    const id = typeof body?.id === 'string' ? body.id : '';
    if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(400, 'That invitation was not found');
    const { data, error } = await admin.auth.admin.getUserById(id);
    const user = data?.user;
    if (error || !user?.invited_at) return fail(404, 'That invitation was not found');
    if (joined(user)) return fail(400, 'They have already joined');
    const { error: removeError } = await admin.auth.admin.deleteUser(id);
    if (removeError) throw removeError;
    if (action === 'revoke') return [200, { ok: true }];
    try {
      await invite(admin, user.email, {
        site: siteUrl(headers), by,
        note: typeof user.user_metadata?.invite_note === 'string' ? user.user_metadata.invite_note : '',
      });
    } catch (resendError) { return fail(resendError?.status === 429 ? 429 : 502, plain(resendError)); }
    return [200, { ok: true }];
  }

  return fail(400, 'Unknown action');
}
