// A team's join link (/demo?join=code). The code is kept while someone signs in or
// creates an account first, then the studio offers the team (JoinTeam.jsx).
const KEY = 'bell-join-team';
const WEEK = 7 * 24 * 3600 * 1000;

export function keepJoinCode() {
  const q = new URLSearchParams(window.location.search);
  const code = q.get('join');
  if (!code) return;
  if (/^[A-Za-z0-9_-]{22}$/.test(code)) { try { localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() })); } catch { /* storage blocked */ } }
  q.delete('join');
  const rest = q.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);
}
export function joinCode() {
  try {
    const { code, at } = JSON.parse(localStorage.getItem(KEY) || 'null') || {};
    return code && Date.now() - at < WEEK ? code : '';
  } catch { return ''; }
}
export const forgetJoinCode = () => { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } };
