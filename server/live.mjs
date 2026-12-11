// Bell Live: public lives, kept apart from Bell's private calls.
//
//   POST /api/live  { action, ... }  every action needs a signed-in member who is 18 or over
//     start  { title, visibility, interest } -> { roomName }  the member's own live, 'friends' (default) or 'public';
//            its country comes from Vercel's x-vercel-ip-country header, for the feed's country rows
//     list   {}                             -> { lives }      public lives on now, and your own, for the feed
//     token  { roomName, invite? }          -> { token, role } host, or viewer (a friends live needs the host's invite)
//     invite { roomName }                   host only: -> { invite } for the friends link
//     visibility { roomName, visibility }   host only: switch the live between friends and public
//     stage  { roomName, identity, onStage } host only: bring a viewer up, or send a guest back
//     remove { roomName, identity }         host only: remove someone from the live
//     end    { roomName }                   host only: end the live for everyone
//     stepDown { roomName }                 a guest leaves the stage and goes back to watching
//
// A live room's name starts with "live-" and ends in the same host tag as a
// call (bell-token-core.mjs), so only the member who started it can host it.
// Viewers watch and send reactions and chat; they publish video only once the
// host brings them on stage. Rooms carry { kind: 'live', title, host,
// visibility } as metadata. A live starts with friends: only people with the
// host's invite link can join, and it stays off the feed until the host makes
// it public.
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { bearer, guestInvite, makeRoomName, memberFromJwt, ownsRoom, verifyInvite } from './bell-token-core.mjs';

const MAX_ROOM = 64;
const MAX_TITLE = 60;
const MAX_STAGE = 3; // guests on stage at once, besides the host
const INVITE_TTL_S = 24 * 3600; // a friends link lasts a day
const cleanVisibility = (v) => (v === 'public' ? 'public' : 'friends');
const LIVE = /^live-[a-z0-9-]{1,48}-h[A-Za-z0-9_-]{12}$/;

const cleanTitle = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE) : '');
const cleanRoom = (v) => (typeof v === 'string' ? v.trim() : '');
const cleanIdentity = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : '');

// The LiveKit server address for room calls: LIVEKIT_URL, or the app's own
// VITE_LIVEKIT_URL turned from wss:// into https://.
export function liveHost(env = process.env) {
  const raw = env.LIVEKIT_URL || env.VITE_LIVEKIT_URL || '';
  return raw.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
}

const INTERESTS = ['Talk', 'Music', 'Gaming', 'Trivia', 'Art', 'Sports', 'Comedy', 'Learning'];
const cleanInterest = (v) => (INTERESTS.includes(v) ? v : '');
const cleanCountry = (v) => (typeof v === 'string' && /^[A-Z]{2}$/.test(v.toUpperCase()) && v.toUpperCase() !== 'XX' ? v.toUpperCase() : '');
const headerOf = (headers, name) => { const v = headers?.[name] ?? headers?.get?.(name); return Array.isArray(v) ? v[0] : v; };
const readMeta = (room) => { try { const m = JSON.parse(room?.metadata || '{}'); return m && m.kind === 'live' ? m : null; } catch { return null; } };

export async function handleLive(body, headers, cfg, deps = {}) {
  if (!cfg.apiKey || !cfg.apiSecret || !cfg.inviteSecret) return [503, { error: "Live isn't available right now. Try again later." }];
  const host = deps.host ?? liveHost();
  if (!host) return [503, { error: "Live isn't available right now. Try again later." }];
  const rooms = deps.rooms || new RoomServiceClient(host, cfg.apiKey, cfg.apiSecret);

  const member = await (deps.member ? deps.member(headers) : memberFromJwt(cfg, bearer(headers)));
  if (!member) return [401, { error: 'Sign in required' }];
  if (!member.profile?.age_confirmed_at) return [403, { error: 'Bell Live is for people 18 and over' }];
  const uid = member.user.id;
  const action = body?.action;

  if (action === 'start') {
    const title = cleanTitle(body?.title);
    if (!title) return [400, { error: 'Give your live a title' }];
    const roomName = makeRoomName(cfg.inviteSecret, uid, `live ${title}`);
    await rooms.createRoom({
      name: roomName,
      emptyTimeout: 120,
      departureTimeout: 60,
      metadata: JSON.stringify({ kind: 'live', title, host: member.profile.display_name || 'Someone', hostId: uid, startedAt: Date.now(), visibility: cleanVisibility(body?.visibility), interest: cleanInterest(body?.interest), country: cleanCountry(headerOf(headers, 'x-vercel-ip-country')) }),
    });
    return [200, { roomName }];
  }

  if (action === 'list') {
    const all = await rooms.listRooms();
    const lives = all
      .map((r) => ({ r, m: readMeta(r) }))
      .filter(({ r, m }) => m && LIVE.test(r.name) && (m.visibility === 'public' || m.hostId === uid))
      .map(({ r, m }) => ({ roomName: r.name, title: m.title, host: m.host, viewers: Math.max(0, Number(r.numParticipants || 0) - 1), startedAt: m.startedAt, mine: m.hostId === uid, visibility: cleanVisibility(m.visibility), interest: cleanInterest(m.interest), country: cleanCountry(m.country) }))
      .sort((a, b) => b.viewers - a.viewers)
      .slice(0, 60);
    return [200, { lives }];
  }

  const roomName = cleanRoom(body?.roomName);
  if (!roomName || roomName.length > MAX_ROOM || !LIVE.test(roomName)) return [400, { error: "That live link doesn't look right." }];
  const isHost = ownsRoom(cfg.inviteSecret, uid, roomName);

  if (action === 'token') {
    // a viewer can only join a live that is on now; the host can always come back
    const [room] = await rooms.listRooms([roomName]);
    const meta = readMeta(room);
    const visibility = cleanVisibility(meta?.visibility);
    if (!isHost) {
      if (!meta) return [404, { error: 'This live has ended' }];
      // a friends live is for people the host invited
      if (visibility !== 'public' && !verifyInvite(cfg.inviteSecret, roomName, body?.invite)) {
        return [403, { error: 'This live is for friends of the host. Ask them for the link.' }];
      }
    }
    const role = isHost ? 'host' : 'viewer';
    const token = new AccessToken(cfg.apiKey, cfg.apiSecret, {
      identity: uid,
      name: member.profile.display_name || 'Someone',
      ttl: '4h',
      metadata: JSON.stringify({ photoURL: member.profile.photo_url || '' }),
      attributes: { role },
    });
    token.addGrant({ room: roomName, roomJoin: true, canSubscribe: true, canPublishData: true, canPublish: isHost, canUpdateOwnMetadata: false });
    return [200, { token: await token.toJwt(), role, visibility }];
  }

  if (action === 'stepDown') {
    // a guest leaves the stage on their own and goes back to watching
    if (isHost) return [400, { error: 'The host stays on stage. End the live instead.' }];
    await rooms.updateParticipant(roomName, uid, {
      attributes: { role: 'viewer' },
      permission: { canSubscribe: true, canPublishData: true, canPublish: false },
    });
    return [200, { ok: true }];
  }

  if (!isHost) return [403, { error: 'Only the host can do that' }];

  if (action === 'stage') {
    const identity = cleanIdentity(body?.identity);
    if (!identity || identity === uid) return [400, { error: 'Pick someone in the live' }];
    const onStage = Boolean(body?.onStage);
    if (onStage) {
      const people = await rooms.listParticipants(roomName);
      const up = people.filter((p) => p.attributes?.role === 'guest' && p.identity !== identity).length;
      if (up >= MAX_STAGE) return [409, { error: `The stage holds ${MAX_STAGE} guests. Send someone back first.` }];
    }
    await rooms.updateParticipant(roomName, identity, {
      attributes: { role: onStage ? 'guest' : 'viewer' },
      permission: { canSubscribe: true, canPublishData: true, canPublish: onStage },
    });
    return [200, { ok: true }];
  }

  if (action === 'invite') {
    const exp = Math.floor(Date.now() / 1000) + INVITE_TTL_S;
    return [200, { invite: guestInvite(cfg.inviteSecret, roomName, exp, { host: member.profile.display_name || '' }), expiresAt: exp }];
  }

  if (action === 'visibility') {
    const [room] = await rooms.listRooms([roomName]);
    const meta = readMeta(room);
    if (!meta) return [404, { error: 'This live has ended' }];
    const visibility = cleanVisibility(body?.visibility);
    await rooms.updateRoomMetadata(roomName, JSON.stringify({ ...meta, visibility }));
    return [200, { visibility }];
  }

  if (action === 'remove') {
    const identity = cleanIdentity(body?.identity);
    if (!identity || identity === uid) return [400, { error: 'Pick someone in the live' }];
    await rooms.removeParticipant(roomName, identity);
    return [200, { ok: true }];
  }

  if (action === 'end') {
    await rooms.deleteRoom(roomName);
    return [200, { ok: true }];
  }

  return [400, { error: 'Unknown action' }];
}
