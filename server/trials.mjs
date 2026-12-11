// One free trial per person. A new account gets none when the same device, or the
// same address written another way (plus tags, dots in Gmail), already had one, when
// the address is a throwaway, or when its network started three trials that day. It
// still works, on the limited free version. The rules run in the database
// (claim_trial in supabase/migrations/*_trials.sql).
//
// The device is a signed cookie the page cannot read or change. Clearing cookies
// removes it; the email and network rules are what stand behind it.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { TRIALS_FROM, trialEnds } from './plans.mjs';

const COOKIE = 'bell_device';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const THROWAWAY = new Set(['mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', 'grr.la', '10minutemail.com', '10minutemail.net', 'temp-mail.org', 'temp-mail.io', 'tempmail.com', 'tempmail.dev', 'tempmailo.com', 'yopmail.com', 'yopmail.net', 'throwawaymail.com', 'getnada.com', 'nada.email', 'maildrop.cc', 'trashmail.com', 'trashmail.de', 'dispostable.com', 'fakeinbox.com', 'mohmal.com', 'emailondeck.com', 'mintemail.com', 'moakt.com', 'mytemp.email', 'burnermail.io', 'spamgourmet.com', 'mailnesia.com', 'mail.tm', 'inboxkitten.com', 'tempr.email', 'discard.email']);

const mac = (secret, kind, v) => createHmac('sha256', secret).update(`${kind}.${v}`).digest('base64url');
const same = (x, y) => { const a = Buffer.from(String(x)); const b = Buffer.from(String(y)); return a.length === b.length && timingSafeEqual(a, b); };

// The same inbox always gives the same answer.
export function plainEmail(email) {
  const [name = '', host = ''] = String(email || '').trim().toLowerCase().split('@');
  const gmail = host === 'gmail.com' || host === 'googlemail.com';
  const base = name.split('+')[0];
  return `${gmail ? base.replace(/\./g, '') : base}@${gmail ? 'gmail.com' : host}`;
}
export function isThrowaway(email) {
  const parts = String(email || '').toLowerCase().split('@')[1]?.split('.') || [];
  return parts.some((_, i) => THROWAWAY.has(parts.slice(i).join('.')));
}
// One home or office: the whole address, or the first half of an IPv6 one.
export function network(headers) {
  const ip = String(headers?.['x-real-ip'] || headers?.['x-forwarded-for'] || '').split(',')[0].trim().toLowerCase();
  if (!ip.includes(':') || ip.startsWith('::ffff:')) return ip.replace('::ffff:', '');
  const [left, right = ''] = ip.split('::');
  const a = left.split(':').filter(Boolean);
  const b = right.split(':').filter(Boolean);
  return [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

const readDevice = (secret, headers) => {
  const raw = String(headers?.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || '';
  const [id, sig] = raw.split('.');
  return UUID.test(id) && sig && same(sig, mac(secret, 'device', id)) ? id : null;
};

// { ends, used, cookie }: `ends` in milliseconds (already past when there is no trial),
// `used` says why there is none, `cookie` marks this device (the Plan status sets it).
export async function trialFor(db, cfg, user, headers) {
  const ends = trialEnds(user.created_at);
  const secret = cfg.inviteSecret;
  if (!secret) return { ends, used: null, cookie: null };
  const device = readDevice(secret, headers) || randomUUID();
  const cookie = `${COOKIE}=${device}.${mac(secret, 'device', device)}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=34560000`;
  const ip = network(headers);
  const { data, error } = await db.rpc('claim_trial', {
    p_user: user.id, p_email: mac(secret, 'email', plainEmail(user.email)), p_device: device, p_ip: ip ? mac(secret, 'ip', ip) : null,
    p_ends: new Date(ends).toISOString(), p_known: Date.parse(user.created_at) < Date.parse(TRIALS_FROM), p_block: isThrowaway(user.email) ? 'throwaway' : null,
  });
  if (error || !data?.[0]) {
    console.error('Trial check failed, so the trial was allowed:', error?.code || '', String(error?.message || 'no answer').slice(0, 200));
    return { ends, used: null, cookie };
  }
  const t = data[0];
  return { ends: t.granted ? Date.parse(t.ends_at) : Date.parse(user.created_at), used: t.granted ? null : t.reason, cookie };
}
