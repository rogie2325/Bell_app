// Bell token logic shared by the local dev server and a future serverless deploy.
//
//   POST /api/token   member: Authorization: Bearer <supabase jwt>, { roomName, participantName }
//                     guest:  { roomName, participantName, invite }
//   POST /api/invite  member only: { roomName } -> { invite } for a guest link
//
// Members get attribute role=member, guests role=guest. Guests cannot edit their
// own attributes, so they cannot promote themselves and drive a presentation.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { AccessToken } from 'livekit-server-sdk';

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

function verifyInvite(secret, room, invite) {
  const [expStr, mac] = String(invite || '').split('.');
  const exp = Number(expStr);
  if (!exp || !mac || exp < Date.now() / 1000) return false;
  const a = Buffer.from(mac);
  const b = Buffer.from(sign(secret, room, exp));
  return a.length === b.length && timingSafeEqual(a, b);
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
    identity = member.user.id;
    name = requested || member.profile.display_name || 'Guest';
    role = 'member';
    metadata = JSON.stringify({ photoURL: member.profile.photo_url, bio: member.profile.bio });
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
  const exp = Math.floor(Date.now() / 1000) + INVITE_TTL_S;
  return [200, { invite: `${exp}.${sign(cfg.inviteSecret, roomName, exp)}`, expiresAt: exp }];
}
