// Scheduled calls on the presenter's own Google Calendar, through Nango.
// Google Calendar is the record: a scheduled call is an event that carries its
// deck and room in private properties only this app reads, so moving or
// deleting it in Google Calendar is all it takes to move or cancel the call.
// Google sends the guests their invitations, updates and cancellations.
import { createClient } from '@supabase/supabase-js';
import { bearer, guestInvite, makeRoomName, memberFromJwt, ownsRoom, siteUrl } from './bell-token-core.mjs';
import { nangoFor, nangoReady } from './nango.mjs';

const google = nangoFor('calendar', ['google-calendar']);
const EVENTS = '/calendar/v3/calendars/primary/events';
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

// What the studio shows for one scheduled call.
const toCall = (e) => ({
  id: e.id,
  title: e.summary || 'Bell Live call',
  start: e.start?.dateTime,
  end: e.end?.dateTime,
  deckId: e.extendedProperties?.private?.bellDeck || null,
  room: e.extendedProperties?.private?.bellRoom || null,
  link: e.location || '',
  calendarUrl: e.htmlLink || '',
  guests: (e.attendees || []).filter((a) => !a.self && !a.resource).map((a) => ({ email: a.email, reply: a.responseStatus || 'needsAction' })),
});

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
      const allowed = await google.keys();
      if (!allowed.length) throw fail("Calendar scheduling isn't set up yet.", 409);
      return [200, { token: await google.session(user, allowed) }];
    }
    const conn = (await google.connections(user.id))[0];
    if (action === 'status') return [200, { configured: true, connected: Boolean(conn) }];
    if (!conn) return [409, { error: 'Connect Google Calendar first', code: 'not_connected' }];

    if (action === 'list') {
      const q = new URLSearchParams({
        timeMin: new Date(Date.now() - 2 * 3600 * 1000).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '20', privateExtendedProperty: 'bell=1',
      });
      const data = await google.proxy(conn, `${EVENTS}?${q}`);
      return [200, { calls: (data.items || []).filter((e) => e.status !== 'cancelled' && e.start?.dateTime).map(toCall).filter((c) => Date.parse(c.end) > Date.now() - 30 * 60 * 1000 && ownsRoom(cfg.inviteSecret, user.id, c.room || '')) }];
    }

    if (action === 'busy') {
      const { start, end } = cleanTimes(body);
      const q = new URLSearchParams({ timeMin: new Date(start).toISOString(), timeMax: new Date(end).toISOString(), singleEvents: 'true', maxResults: '10' });
      const data = await google.proxy(conn, `${EVENTS}?${q}`);
      const clash = (data.items || []).find((e) => e.status !== 'cancelled' && e.start?.dateTime && e.transparency !== 'transparent'
        && !(e.attendees || []).some((a) => a.self && a.responseStatus === 'declined'));
      return [200, { busy: Boolean(clash), title: clash ? text(clash.summary, 80) || 'another event' : '' }];
    }

    if (action === 'schedule') {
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
      const q = new URLSearchParams({ sendUpdates: guests.length ? 'all' : 'none' });
      const event = await google.proxy(conn, `${EVENTS}?${q}`, {
        method: 'POST',
        body: {
          summary: title,
          location: link,
          description: [note, `Join ${host} on Bell Live:\n${link}`, 'It opens in your browser. Type your name to join, no account needed.'].filter(Boolean).join('\n\n'),
          start: { dateTime: new Date(start).toISOString(), timeZone },
          end: { dateTime: new Date(end).toISOString(), timeZone },
          attendees: guests.map((email) => ({ email })),
          guestsCanModify: false,
          reminders: { useDefault: true },
          extendedProperties: { private: { bell: '1', bellDeck: deck.id, bellRoom: room } },
        },
      });
      return [200, { call: toCall(event), minutes, invited: guests.length }];
    }

    if (action === 'cancel') {
      const id = text(body.id, 200);
      if (!/^[a-z0-9_-]{5,200}$/i.test(id)) throw fail('That call was not found', 404);
      const event = await google.proxy(conn, `${EVENTS}/${id}`);
      // only calls made by Bell can be cancelled from Bell
      if (event.extendedProperties?.private?.bell !== '1') throw fail('That call was not found', 404);
      await google.proxy(conn, `${EVENTS}/${id}?sendUpdates=all`, { method: 'DELETE' });
      return [200, { ok: true }];
    }

    if (action === 'disconnect') {
      await google.disconnect(conn);
      return [200, { ok: true }];
    }
    return [400, { error: 'Something went wrong. Try again.' }];
  } catch (error) {
    if (error.status) return [error.status, { error: error.message }];
    console.error('Calendar error', error);
    return [502, { error: 'Could not reach your calendar. Try again in a minute.' }];
  }
}
