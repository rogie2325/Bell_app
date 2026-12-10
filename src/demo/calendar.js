// The presenter's Google or Outlook calendar (server/calendar.mjs), from the browser.
import { postJson } from './api';

const ask = (action, body = {}) => postJson('/api/calendar', { action, ...body });
let status = null;
// Asked once per visit; connecting or disconnecting asks again.
export const calendarStatus = (again = false) => {
  if (again) status = null;
  status ??= ask('status').catch((e) => { status = null; throw e; });
  return status;
};
export const myZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
export const zoneName = (date = new Date()) => new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(date).find((p) => p.type === 'timeZoneName')?.value || '';
export const listCalls = async () => (await ask('list')).calls;
export const checkBusy = (start, minutes) => ask('busy', { start, minutes });
export const scheduleCall = (call) => ask('schedule', { ...call, timeZone: myZone() });
export const cancelCall = (id) => ask('cancel', { id });
export async function disconnectCalendar() { await ask('disconnect'); return calendarStatus(true); }

// Opens Google's or Microsoft's own sign-in in Nango's window. Resolves true once connected,
// false if the window was closed first.
export async function connectCalendar() {
  const { token } = await ask('session');
  const { default: Nango } = await import('@nangohq/frontend');
  return new Promise((resolve, reject) => {
    let connected = false;
    const ui = new Nango().openConnectUI({
      sessionToken: token,
      onEvent: (event) => {
        if (event.type === 'connect') { connected = true; calendarStatus(true).catch(() => {}); ui?.close?.(); resolve(true); }
        if (event.type === 'error') reject(new Error(event.payload?.errorMessage || 'Your calendar could not be connected. Try again.'));
        if (event.type === 'close') resolve(connected);
      },
    });
  });
}

export const splitEmails = (v) => [...new Set(String(v || '').split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
export const isEmail = (e) => /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/.test(e);
const p2 = (n) => String(n).padStart(2, '0');
export const dayValue = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const timeValue = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
// The next half hour that is at least an hour away.
export function nextSlot(now = new Date()) {
  const d = new Date(now.getTime() + 60 * 60 * 1000);
  d.setMinutes(d.getMinutes() > 30 ? 60 : d.getMinutes() > 0 ? 30 : 0, 0, 0);
  return d;
}
export const whenText = (iso) => new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
