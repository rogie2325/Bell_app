// Scheduled calls on the presenter's own calendar (Google or Outlook), through
// Nango. The calendar is the record: a scheduled call is an event that carries
// its deck and room in private properties only this app reads, so moving or
// deleting it there is all it takes to move or cancel the call. Google or
// Microsoft sends the guests their invitations, updates and cancellations.
import { createClient } from '@supabase/supabase-js';
import { bearer, guestInvite, makeRoomName, memberFromJwt, ownsRoom, siteUrl } from './bell-token-core.mjs';
import { callsNeedPlan } from './access.mjs';
import { nangoFor, nangoReady } from './nango.mjs';

const calendars = nangoFor('calendar', ['google-calendar', 'outlook']);
const NAMES = { 'google-calendar': 'Google Calendar', outlook: 'Outlook' };
const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_GUESTS = 20;
const DAY = 24 * 3600 * 1000;
const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const zoneOk = (z) => { try { new Intl.DateTimeFormat('en-US', { timeZone: z }); return Boolean(z); } catch { return false; } };

export function cleanGuests(list) {
  const emails = [...new Set((Array.isArray(list) ? list : []).map((e) => text(e, 200).toLowerCase()).filter(Boolean))];
  const bad = emails.find((e) => !EMAIL_RE.test(e));
  if (bad) throw fail(`${bad} doesn't look like an email address`);
  if (emails.length > MAX_GUESTS) throw fail(`Invite up to ${MAX_GUESTS} people to one call`);
  return emails;
}

function cleanTimes(body, now = Date.now()) {
  const start = Date.parse(body?.start);
  const minutes = [15, 30, 45, 60, 90].includes(Number(body?.minutes)) ? Number(body.minutes) : 30;
  if (!Number.isFinite(start)) throw fail('Pick a date and time');
  if (start < now - 60 * 1000) throw fail('That time has already passed. Pick a later one.');
  if (start > now + 365 * DAY) throw fail('Pick a time within the next year');
  return { start, end: start + minutes * 60 * 1000, minutes };
}

// Both calendars answer in one shape: { id, title, start, end, deckId, room, link, calendarUrl, guests }.
const query = (o) => new URLSearchParams(o);
const G = '/calendar/v3/calendars/primary/events';
const google = {
  shape: (e) => ({
    id: e.id, title: e.summary || 'Bell Live call', start: e.start?.dateTime, end: e.end?.dateTime,
    deckId: e.extendedProperties?.private?.bellDeck || null, room: e.extendedProperties?.private?.bellRoom || null,
    link: e.location || '', calendarUrl: e.htmlLink || '',
    guests: (e.attendees || []).filter((a) => !a.self && !a.resource).map((a) => ({ email: a.email, reply: a.responseStatus || 'needsAction' })),
  }),
  async upcoming(c, from) {
    const data = await calendars.proxy(c, `${G}?${query({ timeMin: from, singleEvents: 'true', orderBy: 'startTime', maxResults: '20', privateExtendedProperty: 'bell=1' })}`);
    return (data.items || []).filter((e) => e.status !== 'cancelled' && e.start?.dateTime).map(google.shape);
  },
  async clash(c, from, to) {
    const data = await calendars.proxy(c, `${G}?${query({ timeMin: from, timeMax: to, singleEvents: 'true', maxResults: '10' })}`);
    const hit = (data.items || []).find((e) => e.status !== 'cancelled' && e.start?.dateTime && e.transparency !== 'transparent'
      && !(e.attendees || []).some((a) => a.self && a.responseStatus === 'declined'));
    return hit ? hit.summary || 'another event' : '';
  },
  create: async (c, { title, link, description, start, end, timeZone, guests, deckId, room }) => google.shape(await calendars.proxy(c, `${G}?${query({ sendUpdates: guests.length ? 'all' : 'none' })}`, {
    method: 'POST',
    body: {
      summary: title, location: link, description, start: { dateTime: start, timeZone }, end: { dateTime: end, timeZone },
      attendees: guests.map((email) => ({ email })), guestsCanModify: false, reminders: { useDefault: true },
      extendedProperties: { private: { bell: '1', bellDeck: deckId, bellRoom: room } },
    },
  })),
  async find(c, id) { const e = await calendars.proxy(c, `${G}/${id}`); return e.extendedProperties?.private?.bell === '1' ? google.shape(e) : null; },
  remove: (c, call) => calendars.proxy(c, `${G}/${call.id}?sendUpdates=all`, { method: 'DELETE' }),
};

const PROP = 'String {6b1f1c52-6a0e-4c0e-9d52-2f4f0a3c7b11} Name BellLive';
const EXPAND = { $expand: `singleValueExtendedProperties($filter=id eq '${PROP}')` };
const utc = (t) => (t?.dateTime ? new Date(/Z$/.test(t.dateTime) ? t.dateTime : `${t.dateTime}Z`).toISOString() : '');
const REPLY = { accepted: 'accepted', declined: 'declined', tentativelyAccepted: 'tentative' };
const outlook = {
  shape(e) {
    let mine = {};
    try { mine = JSON.parse(e.singleValueExtendedProperties?.find((p) => p.id.toLowerCase() === PROP.toLowerCase())?.value || '{}'); } catch { /* not ours */ }
    return {
      id: e.id, title: e.subject || 'Bell Live call', start: utc(e.start), end: utc(e.end), deckId: mine.deck || null, room: mine.room || null,
      link: e.location?.displayName || '', calendarUrl: e.webLink || '',
      guests: (e.attendees || []).map((a) => ({ email: a.emailAddress?.address || '', reply: REPLY[a.status?.response] || 'needsAction' })),
    };
  },
  view: async (c, from, to, extra = {}) => (await calendars.proxy(c, `/v1.0/me/calendarView?${query({ startDateTime: from, endDateTime: to, $orderby: 'start/dateTime', $top: '100', ...extra })}`)).value || [],
  async upcoming(c, from) {
    const list = await outlook.view(c, from, new Date(Date.parse(from) + 120 * DAY).toISOString(), EXPAND);
    return list.filter((e) => !e.isCancelled).map(outlook.shape).filter((x) => x.room).slice(0, 20);
  },
  async clash(c, from, to) {
    const hit = (await outlook.view(c, from, to)).find((e) => !e.isCancelled && !e.isAllDay && e.showAs !== 'free' && e.responseStatus?.response !== 'declined');
    return hit ? hit.subject || 'another event' : '';
  },
  // Graph takes UTC times; each person's Outlook shows them in their own zone
  create: async (c, { title, link, description, start, end, guests, deckId, room }) => outlook.shape({
    ...(await calendars.proxy(c, '/v1.0/me/events', {
      method: 'POST',
      body: {
        subject: title, body: { contentType: 'text', content: description }, location: { displayName: link },
        start: { dateTime: start.replace('Z', ''), timeZone: 'UTC' }, end: { dateTime: end.replace('Z', ''), timeZone: 'UTC' },
        attendees: guests.map((address) => ({ emailAddress: { address }, type: 'required' })), allowNewTimeProposals: true,
        singleValueExtendedProperties: [{ id: PROP, value: JSON.stringify({ deck: deckId, room }) }],
      },
    })),
    singleValueExtendedProperties: [{ id: PROP, value: JSON.stringify({ deck: deckId, room }) }],
  }),
  async find(c, id) { const x = outlook.shape(await calendars.proxy(c, `/v1.0/me/events/${encodeURIComponent(id)}?${query(EXPAND)}`)); return x.room ? x : null; },
  // a call with guests is cancelled, which tells them; one with nobody invited is just removed
  remove: (c, call) => (call.guests.length
    ? calendars.proxy(c, `/v1.0/me/events/${encodeURIComponent(call.id)}/cancel`, { method: 'POST', body: { comment: 'This call has been cancelled.' } })
    : calendars.proxy(c, `/v1.0/me/events/${encodeURIComponent(call.id)}`, { method: 'DELETE' })),
};
const ADAPTERS = { 'google-calendar': google, outlook };

export async function handleCalendar(body, headers, cfg) {
  const jwt = bearer(headers);
  const member = await memberFromJwt(cfg, jwt);
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  const { user, profile } = member;
  const action = body?.action;
  if (!nangoReady()) {
    return action === 'status' ? [200, { configured: false, connected: false }] : [503, { error: "Calendar scheduling isn't set up yet." }];
  }

  try {
    if (action === 'session') {
      const allowed = await calendars.keys();
      if (!allowed.length) throw fail("Calendar scheduling isn't set up yet.", 409);
      return [200, { token: await calendars.session(user, allowed) }];
    }
    const conn = (await calendars.connections(user.id))[0];
    if (action === 'status') return [200, { configured: true, connected: Boolean(conn), name: conn ? NAMES[conn.provider] : '', ...(body.detail ? { available: await calendars.available() } : {}) }];
    if (!conn) return [409, { error: 'Connect your calendar first', code: 'not_connected' }];
    const calendar = ADAPTERS[conn.provider];

    if (action === 'list') {
      const calls = await calendar.upcoming(conn, new Date(Date.now() - 2 * 3600 * 1000).toISOString());
      return [200, { calls: calls.filter((c) => Date.parse(c.end) > Date.now() - 30 * 60 * 1000 && ownsRoom(cfg.inviteSecret, user.id, c.room || '')) }];
    }

    if (action === 'busy') {
      const { start, end } = cleanTimes(body);
      const title = await calendar.clash(conn, new Date(start).toISOString(), new Date(end).toISOString());
      return [200, { busy: Boolean(title), title: text(title, 80) }];
    }

    if (action === 'schedule') {
      const stop = await callsNeedPlan(cfg, user, headers);
      if (stop) return stop;
      const guests = cleanGuests(body.guests);
      const { start, end, minutes } = cleanTimes(body);
      const timeZone = zoneOk(body.timeZone) ? body.timeZone : 'UTC';
      if (!UUID.test(body.deckId || '')) throw fail('Pick a presentation for this call');
      // read as the member, so only their own deck can be scheduled
      const db = createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${jwt}` } } });
      const { data: deck, error } = await db.from('demo_decks').select('id, title').eq('id', body.deckId).maybeSingle();
      if (error) throw error;
      if (!deck) throw fail('That presentation was not found', 404);

      const title = text(body.title, 120) || deck.title || 'Bell Live call';
      const host = text(profile.display_name, 60) || 'Your host';
      const note = text(body.note, 600);
      const room = makeRoomName(cfg.inviteSecret, user.id, title);
      // good for a month past the call, so it still opens if the event is moved
      const invite = guestInvite(cfg.inviteSecret, room, Math.floor((end + 30 * DAY) / 1000), { host, title });
      const link = `${siteUrl(headers)}/demo/room/${encodeURIComponent(room)}?invite=${encodeURIComponent(invite)}`;
      const call = await calendar.create(conn, {
        title, link, guests, timeZone, deckId: deck.id, room, start: new Date(start).toISOString(), end: new Date(end).toISOString(),
        description: [note, `Join ${host} on Bell Live:\n${link}`, 'It opens in your browser. Type your name to join, no account needed.'].filter(Boolean).join('\n\n'),
      });
      return [200, { call, minutes, invited: guests.length, by: conn.provider === 'outlook' ? 'Microsoft' : 'Google' }];
    }

    if (action === 'cancel') {
      const id = text(body.id, 400);
      if (!/^[a-z0-9_=-]{5,400}$/i.test(id)) throw fail('That call was not found', 404);
      // only calls made by Bell can be cancelled from Bell
      const call = await calendar.find(conn, id);
      if (!call) throw fail('That call was not found', 404);
      await calendar.remove(conn, call);
      return [200, { ok: true }];
    }

    if (action === 'disconnect') {
      await calendars.disconnect(conn);
      return [200, { ok: true }];
    }
    return [400, { error: 'Something went wrong. Try again.' }];
  } catch (error) {
    if (error.status) return [error.status, { error: error.message }];
    console.error('Calendar error', error);
    return [502, { error: 'Could not reach your calendar. Try again in a minute.' }];
  }
}
