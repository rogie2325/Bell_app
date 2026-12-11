// Bell token logic shared by the local dev server and a future serverless deploy.
//
//   POST /api/token   member: Authorization: Bearer <supabase jwt>, { roomName, participantName }
//                     guest:  { roomName, participantName, invite }
//   POST /api/invite  the room's own member only: { roomName } -> { invite } for a guest link
//   POST /api/room    member only: { title } -> { roomName } for a new call
//
// A room belongs to the member who opened it: its name ends in a tag signed
// with that member's id. Only that member joins it as role=member; anyone else,
// signed in or not, needs the guest link and joins as a guest.
//
// Members get attribute role=member, guests role=guest. Guests cannot edit their
// own attributes, so they cannot promote themselves and drive a presentation.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { AccessToken } from 'livekit-server-sdk';
import { callsNeedPlan } from './access.mjs';

const MAX_NAME = 60;
const MAX_ROOM = 64;
const INVITE_TTL_S = 7 * 24 * 3600;

export function bellConfig(env = process.env) {
  const isProd = env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production';
  return {
    supabaseUrl: env.SUPABASE_URL || env.VITE_SUPABASE_URL,
    supabaseKey: env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY,
    apiKey: env.LIVEKIT_API_KEY || (isProd ? '' : 'devkey'),
    apiSecret: env.LIVEKIT_API_SECRET || (isProd ? '' : 'secret'),
    inviteSecret: env.INVITE_SECRET || (isProd ? '' : 'local-dev-invite-secret'),
  };
}

const cleanRoom = (v) => (typeof v === 'string' ? v.trim() : '');
const cleanName = (v) => (typeof v === 'string' ? v.trim().slice(0, MAX_NAME) : '');

const sign = (secret, room, exp) => createHmac('sha256', secret).update(`${room}.${exp}`).digest('base64url');
// Newer links also carry who is inviting whom to what, for the message preview:
// "<exp>.<mac>.<card>". The card is covered by the mac; 24 characters keep it short (144 bits).
const signCard = (secret, room, exp, card) => createHmac('sha256', secret).update(`card.${room}.${exp}.${card}`).digest('base64url').slice(0, 24);
const same = (x, y) => { const a = Buffer.from(String(x)); const b = Buffer.from(String(y)); return a.length === b.length && timingSafeEqual(a, b); };
const signedBy = (secret, room, invite) => {
  const [exp, mac, card] = String(invite || '').split('.');
  if (!secret || !Number(exp) || !mac) return false;
  return same(mac, card === undefined ? sign(secret, room, Number(exp)) : signCard(secret, room, Number(exp), card));
};
const packCard = ({ host, title, guest } = {}) => {
  const t = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  return Buffer.from(JSON.stringify([t(host, 40), t(title, 80), t(guest, 30)])).toString('base64url');
};
// The card of a genuine link (even an expired one), or null.
export function readInviteCard(secret, room, invite) {
  const card = String(invite || '').split('.')[2];
  if (!card || !signedBy(secret, room, invite)) return null;
  try { const [host, title, guest] = JSON.parse(Buffer.from(card, 'base64url').toString()); return { host, title, guest }; } catch { return null; }
}

function verifyInvite(secret, room, invite) {
  const exp = Number(String(invite || '').split('.')[0]);
  return exp > Date.now() / 1000 && signedBy(secret, room, invite);
}

// ---------- rooms: "<slug>-<5 random>-h<12 char tag>" ----------
const HOST_TAG = /^(.{1,48})-h([A-Za-z0-9_-]{12})$/;
const hostTag = (secret, userId, base) => createHmac('sha256', secret).update(`host.${userId}.${base}`).digest('base64url').slice(0, 12);
export const ownsRoom = (secret, userId, roomName) => {
  const m = HOST_TAG.exec(roomName);
  if (!m || !secret || !userId) return false;
  const a = Buffer.from(m[2]);
  const b = Buffer.from(hostTag(secret, userId, m[1]));
  return a.length === b.length && timingSafeEqual(a, b);
};

// A readable room name with a tag only its host can use.
export function makeRoomName(secret, userId, title) {
  const slug = String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'demo';
  const base = `${slug}-${crypto.randomUUID().replace(/-/g, '').slice(0, 5)}`;
  return `${base}-h${hostTag(secret, userId, base)}`;
}
// The signed part of a guest link, good until `exp` (seconds).
export const guestInvite = (secret, roomName, exp, card) => {
  const packed = packCard(card);
  return `${exp}.${signCard(secret, roomName, exp, packed)}.${packed}`;
};

// Where links in messages point: the fixed address, or the site the member is on.
export function siteUrl(headers) {
  const fixed = (process.env.BELL_SITE_URL || '').replace(/\/$/, '');
  if (/^https?:\/\//.test(fixed)) return fixed;
  const origin = headers?.origin || '';
  return /^https?:\/\/[^\s/]+$/.test(origin) ? origin : 'https://bell-live.app';
}

export async function memberFromJwt(cfg, jwt) {
  if (!jwt || !cfg.supabaseUrl || !cfg.supabaseKey) return null;
  const supabase = createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
  const { data: { user }, error } = await supabase.auth.getUser(jwt);
  if (error || !user) return null;
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('display_name, photo_url, bio, age_confirmed_at')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  return { user, profile };
}

export const bearer = (headers) => (headers?.authorization || headers?.Authorization || '').match(/^Bearer (.+)$/)?.[1];

// Returns [status, body]
export async function handleToken(body, headers, cfg) {
  if (!cfg.apiKey || !cfg.apiSecret) return [503, { error: "Video calls aren't available right now. Try again later." }];
  const roomName = cleanRoom(body?.roomName);
  if (!roomName || roomName.length > MAX_ROOM) return [400, { error: "That call link doesn't look right. Check it and try again." }];
  const requested = cleanName(body?.participantName);
  const jwt = bearer(headers);

  let identity;
  let name;
  let role;
  let metadata = '';

  if (jwt) {
    const member = await memberFromJwt(cfg, jwt);
    if (!member) return [401, { error: 'Sign in required' }];
    if (!member.profile?.age_confirmed_at) return [403, { error: 'Bell is for people 18 and over' }];
    if (ownsRoom(cfg.inviteSecret, member.user.id, roomName)) {
      const stop = await callsNeedPlan(cfg, member.user, headers);
      if (stop) return stop;
      identity = member.user.id;
      name = requested || member.profile.display_name || 'Guest';
      role = 'member';
      metadata = JSON.stringify({ photoURL: member.profile.photo_url, bio: member.profile.bio });
    } else if (cfg.inviteSecret && verifyInvite(cfg.inviteSecret, roomName, body?.invite)) {
      // someone with their own Bell account, in another member's call: a guest like any other
      identity = `guest-${crypto.randomUUID().slice(0, 8)}`;
      name = requested || member.profile.display_name || 'Guest';
      role = 'guest';
    } else {
      return [403, { error: 'This call belongs to someone else. Ask them for the guest link.' }];
    }
  } else if (body?.invite) {
    if (!cfg.inviteSecret || !verifyInvite(cfg.inviteSecret, roomName, body.invite)) {
      return [403, { error: 'This invite link is invalid or expired' }];
    }
    if (!requested) return [400, { error: 'Enter your name' }];
    identity = `guest-${crypto.randomUUID().slice(0, 8)}`;
    name = requested;
    role = 'guest';
  } else {
    return [401, { error: 'Sign in required' }];
  }

  const token = new AccessToken(cfg.apiKey, cfg.apiSecret, { identity, name, ttl: '3h', metadata, attributes: { role } });
  token.addGrant({
    room: roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    canUpdateOwnMetadata: role === 'member',
  });
  return [200, { token: await token.toJwt(), role }];
}

export async function handleInvite(body, headers, cfg) {
  const roomName = cleanRoom(body?.roomName);
  if (!roomName || roomName.length > MAX_ROOM) return [400, { error: "That call link doesn't look right. Check it and try again." }];
  if (!cfg.inviteSecret) return [503, { error: "Guest links aren't available right now. Try again later." }];
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  if (!ownsRoom(cfg.inviteSecret, member.user.id, roomName)) return [403, { error: 'Only the person who started this call can share its guest link.' }];
  const stop = await callsNeedPlan(cfg, member.user, headers);
  if (stop) return stop;
  const exp = Math.floor(Date.now() / 1000) + INVITE_TTL_S;
  return [200, { invite: guestInvite(cfg.inviteSecret, roomName, exp, { host: member.profile.display_name || '', title: body?.title, guest: body?.guest }), expiresAt: exp }];
}

// A new call for the signed-in member: a readable name with a tag only they can use.
export async function handleRoom(body, headers, cfg) {
  if (!cfg.inviteSecret) return [503, { error: "Video calls aren't available right now. Try again later." }];
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member) return [401, { error: 'Sign in required' }];
  if (!member.profile?.age_confirmed_at) return [403, { error: 'Bell is for people 18 and over' }];
  const stop = await callsNeedPlan(cfg, member.user, headers);
  if (stop) return stop;
  return [200, { roomName: makeRoomName(cfg.inviteSecret, member.user.id, body?.title) }];
}
