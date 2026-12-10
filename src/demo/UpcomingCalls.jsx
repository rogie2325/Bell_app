// The next few calls from the presenter's calendar, ready to open. Nothing
// shows until a calendar is connected and has a call in it.
import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Check, Loader2, Play, Trash2 } from 'lucide-react';
import { calendarStatus, cancelCall, listCalls, whenText } from './calendar';
import './schedule.css';

const SHOWN = 3;
const replies = (guests) => {
  if (!guests.length) return 'No one invited';
  const yes = guests.filter((g) => g.reply === 'accepted').length;
  const no = guests.filter((g) => g.reply === 'declined').length;
  const who = guests.length === 1 ? guests[0].email : `${guests.length} guests`;
  return yes || no ? `${who}, ${[yes && `${yes} accepted`, no && `${no} declined`].filter(Boolean).join(', ')}` : `${who}, no reply yet`;
};

export default function UpcomingCalls({ version, decks, onOpen }) {
  const [calls, setCalls] = useState([]);
  const [busy, setBusy] = useState('');
  const [sure, setSure] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const st = await calendarStatus();
    setCalls(st.connected ? await listCalls() : []);
  }, []);
  useEffect(() => { load().catch(() => {}); }, [load, version]);
  // replies and moved times come in when you return to the tab
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') load().catch(() => {}); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [load]);

  const cancel = async (c) => {
    if (sure !== c.id) { setSure(c.id); setTimeout(() => setSure((s) => (s === c.id ? '' : s)), 3500); return; }
    setSure(''); setBusy(c.id); setError('');
    try { await cancelCall(c.id); setCalls((list) => list.filter((x) => x.id !== c.id)); } catch (e) { setError(e.message); } finally { setBusy(''); }
  };
  if (!calls.length) return null;
  return (
    <section className="sc-upcoming" aria-label="Upcoming calls">
      <h2><CalendarCheck size={17} aria-hidden="true" /> Upcoming calls{calls.length > SHOWN ? <span>next {SHOWN} of {calls.length}</span> : null}</h2>
      <ul>
        {calls.slice(0, SHOWN).map((c) => {
          const there = decks.some((d) => d.id === c.deckId);
          return (
            <li key={c.id}>
              <div><strong>{whenText(c.start)}</strong><span title={c.title}>{c.title}</span><span className="bd-muted small" title={c.guests.map((g) => g.email).join(', ')}>{there ? replies(c.guests) : 'Its presentation was deleted'}</span></div>
              <button type="button" className="bd-pill small primary" onClick={() => onOpen(c)} disabled={!there}><Play size={14} /> <span>Open<span className="sc-long"> call</span></span></button>
              <button type="button" className={`bd-icon danger ${sure === c.id ? 'confirm' : ''}`} onClick={() => cancel(c)} disabled={busy === c.id} aria-label={sure === c.id ? 'Confirm: cancel this call and tell the guests' : `Cancel ${c.title}`} title={sure === c.id ? 'Click again to cancel and tell the guests' : 'Cancel this call'}>
                {busy === c.id ? <Loader2 className="bd-spin" size={15} /> : sure === c.id ? <Check size={15} /> : <Trash2 size={15} />}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="bd-error" role="alert">{error}</p>}
    </section>
  );
}
