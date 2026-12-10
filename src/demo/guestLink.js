// The guest link, shared by the host panel and the waiting room: one signed
// invite per room (fetched once, reused), the message that goes with it, and
// how a pick leaves the page.
import { postJson } from './api';

// ---------- one invite per room, shared by every guest link pill ----------

const invites = new Map();
const FRESH_S = 3600; // fetch a new one when the cached invite has less than an hour left

const roomUrl = (roomName, invite) => `${window.location.origin}/demo/room/${encodeURIComponent(roomName)}?invite=${encodeURIComponent(invite)}`;

function cached(roomName) {
  const hit = invites.get(roomName);
  if (hit && (!hit.exp || hit.exp - Date.now() / 1000 > FRESH_S)) return hit;
  return null;
}

// The signed guest URL for a room. Fetched once and reused; a failed fetch is forgotten so the next try asks again.
export function inviteUrl(roomName, who) {
  const hit = cached(roomName);
  if (hit) return hit.promise;
  const entry = { url: null, exp: 0, promise: null };
  entry.promise = postJson('/api/invite', { roomName, title: who?.title || '', guest: who?.guest || '' }).then(({ invite, expiresAt }) => {
    entry.url = roomUrl(roomName, invite);
    entry.exp = Number(expiresAt) || 0;
    return entry.url;
  }).catch((e) => {
    if (invites.get(roomName) === entry) invites.delete(roomName);
    throw e;
  });
  invites.set(roomName, entry);
  return entry.promise;
}

// The URL right now, or null while it is still loading.
export const readyInvite = (roomName) => cached(roomName)?.url || null;

// ---------- the message and the places it can go ----------

// `who` is { host, title, guest }: first names, and the deck the call is about.
const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
export const subjectFor = (who) => (who?.title ? `Your link to join: ${who.title}` : 'Your link to join our call');
// "Hi Dana, it's Elijah. I'd love to walk you through Growth plan for Northpeak. Join me live here"
export const lead = (who) => {
  const hi = first(who?.guest) ? `Hi ${first(who.guest)}` : 'Hi';
  const me = first(who?.host) ? `, it's ${first(who.host)}.` : ',';
  const what = who?.title ? `I'd love to walk you through "${who.title}".` : "I'm ready when you are.";
  return `${hi}${me} ${what} Join me live here, no account needed`;
};
export const shareMessage = (who, url) => `${lead(who)}:\n${url}`;

export const isIOS = () => typeof navigator !== 'undefined'
  && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

// How a pick leaves the page. Web links open a new tab; sms: and mailto: go
// through location so iOS hands them to the app. Kept in one object so a test
// harness can swap them out and nothing real opens.
export const opener = {
  web: (href) => window.open(href, '_blank', 'noopener'),
  app: (href) => { window.location.href = href; },
};
