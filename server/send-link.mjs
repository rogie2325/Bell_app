// Emails a call's guest link from Bell, so the presenter never leaves the call.
//
//   POST /api/send-link  the room's own member only: { roomName, emails, title, guest } -> { sent }
//
// The words are Bell's own, with only names filled in, and each account can email
// a limited number of people a day. Replies go to the presenter.
// Env: RESEND_API_KEY (needed), BELL_MAIL_FROM (optional address on a domain verified in Resend).
import { createClient } from '@supabase/supabase-js';
import { callsNeedPlan, clock, confirmedAdmin } from './access.mjs';
import { bearer, guestInvite, memberFromJwt, ownsRoom, siteUrl } from './bell-token-core.mjs';
import { cleanGuests } from './calendar.mjs';

const MAX_AT_ONCE = 5;
const PER_DAY = 30;
const WEEK = 7 * 24 * 3600;
const RESEND = () => process.env.RESEND_HOST || 'https://api.resend.com';
// names only: no line breaks, and nothing a mail app would turn into a link
const name = (v, n) => (typeof v === 'string' ? v.replace(/https?:\/\/\S*|www\.\S*/gi, '').replace(/[\r\n<>"]+/g, ' ').replace(/\.(?=\S)/g, '. ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function linkEmail({ host, title, guest, link }) {
  const hi = guest ? `Hi ${guest.split(' ')[0]},` : 'Hi,';
  const line = title ? `${host} is ready to walk you through “${title}”.` : `${host} is ready for your call.`;
  const how = 'It opens in your browser. Just type your name to join, no account needed.';
  return {
    subject: title ? `${host} invited you: ${title}` : `${host} invited you to a call`,
    text: `${hi}\n\n${line}\n\nJoin here: ${link}\n\n${how}\n\nReply to this email to reach ${host}.`,
    html: `<!doctype html><html><body style="margin:0;background:#f6f7fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#12142a"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:36px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:28px"><tr><td style="padding:34px 32px"><p style="margin:0 0 22px;font-size:16px;font-weight:800">Bell Live</p><p style="margin:0 0 12px;font-size:17px;line-height:1.5">${html(hi)}</p><p style="margin:0 0 26px;font-size:17px;line-height:1.5">${html(line)}</p><a href="${html(link)}" style="display:inline-block;padding:15px 30px;border-radius:999px;background:#7c3aed;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">Join the call</a><p style="margin:26px 0 0;font-size:14px;line-height:1.5;color:#6b7091">${how} Reply to this email to reach ${html(host)}.</p></td></tr></table></td></tr></table></body></html>`,
  };
}

export async function handleSendLink(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  const { user, profile } = member;
  const roomName = typeof body?.roomName === 'string' ? body.roomName.trim().slice(0, 64) : '';
  if (!cfg.inviteSecret || !ownsRoom(cfg.inviteSecret, user.id, roomName)) return [403, { error: 'Only the person who started this call can send its guest link.' }];
  let emails;
  try { emails = cleanGuests(body?.emails); } catch (e) { return [400, { error: e.message }]; }
  if (!emails.length) return [400, { error: 'Type an email address' }];
  if (emails.length > MAX_AT_ONCE) return [400, { error: `Send to up to ${MAX_AT_ONCE} people at a time` }];
  const stop = await callsNeedPlan(cfg, user, headers);
  if (stop) return stop;
  if (!process.env.RESEND_API_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY) return [503, { error: 'Email isn’t set up yet. Copy the link instead.', code: 'mail_off' }];

  if (!confirmedAdmin(user)) {
    const db = createClient(cfg.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc('use_link_emails', { p_user: user.id, p_day: new Date(clock()).toISOString().slice(0, 10), p_count: emails.length, p_limit: PER_DAY });
    if (error) { console.error('Link emails could not be counted:', error.code || '', String(error.message).slice(0, 200)); return [502, { error: 'That could not be sent. Copy the link instead.' }]; }
    if (!data) return [429, { error: `You can email ${PER_DAY} people a day. Copy the link instead.` }];
  }

  const host = name(profile.display_name, 40) || 'Your host';
  const title = name(body.title, 80);
  const guest = emails.length === 1 ? name(body.guest, 30) : '';
  const invite = guestInvite(cfg.inviteSecret, roomName, Math.floor(Date.now() / 1000) + WEEK, { host, title, guest });
  const mail = linkEmail({ host, title, guest, link: `${siteUrl(headers)}/demo/room/${encodeURIComponent(roomName)}?invite=${encodeURIComponent(invite)}` });
  // one message each, so guests never see one another's address
  const res = await fetch(`${RESEND()}/emails/batch`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(emails.map((to) => ({ from: `${host} via Bell Live <${process.env.BELL_MAIL_FROM || 'invites@bell-live.app'}>`, to: [to], ...(user.email ? { reply_to: user.email } : {}), ...mail }))),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e.message) }));
  if (!res.ok) {
    console.error('Link email failed:', res.status, (await res.text()).slice(0, 200));
    return [502, { error: 'That could not be sent. Copy the link instead.' }];
  }
  return [200, { sent: emails.length }];
}
