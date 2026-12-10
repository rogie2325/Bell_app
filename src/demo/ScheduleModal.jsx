// Put a call on the presenter's Google Calendar and invite the guests. Google
// sends the invitations, with the guest link in them; the call then waits under
// "Upcoming calls" in the studio.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarCheck, CalendarPlus, Check, Copy, Loader2, Send, TriangleAlert, Unplug, X } from 'lucide-react';
import { siGooglecalendar } from 'simple-icons';
import { calendarStatus, checkBusy, connectCalendar, dayValue, disconnectCalendar, isEmail, nextSlot, scheduleCall, splitEmails, timeValue, whenText, zoneName } from './calendar';
import './schedule.css';

const LENGTHS = [15, 30, 45, 60];
const GoogleMark = ({ size = 18 }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={siGooglecalendar.path} fill="#4285F4" /></svg>;

export default function ScheduleModal({ deck, onClose, onScheduled }) {
  const [status, setStatus] = useState(null);
  const [first] = useState(nextSlot);
  const [form, setForm] = useState({ guests: '', day: dayValue(first), time: timeValue(first), minutes: 30, note: '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [clash, setClash] = useState('');
  const [done, setDone] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => { calendarStatus().then(setStatus).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const start = new Date(`${form.day}T${form.time}`);
  const startIso = Number.isNaN(start.getTime()) ? '' : start.toISOString();
  const past = startIso && start.getTime() < Date.now();
  // a quiet heads-up when the time is already taken; it never blocks
  useEffect(() => {
    setClash('');
    if (!status?.connected || !startIso || past) return undefined;
    let live = true;
    const t = setTimeout(() => checkBusy(startIso, form.minutes).then((r) => { if (live && r.busy) setClash(r.title); }).catch(() => {}), 500);
    return () => { live = false; clearTimeout(t); };
  }, [status?.connected, startIso, form.minutes, past]);

  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(''); };
  const connect = async () => {
    setBusy('connect'); setError('');
    try { if (await connectCalendar()) setStatus(await calendarStatus()); } catch (e) { setError(e.message); } finally { setBusy(''); }
  };
  const disconnect = async () => {
    setBusy('disconnect'); setError('');
    try { setStatus(await disconnectCalendar()); } catch (e) { setError(e.message); } finally { setBusy(''); }
  };
  const emails = splitEmails(form.guests);
  const submit = async (e) => {
    e.preventDefault();
    const wrong = emails.find((x) => !isEmail(x));
    if (wrong) { setError(`${wrong} doesn't look like an email address.`); return; }
    if (!startIso) { setError('Pick a date and time.'); return; }
    if (past) { setError('That time has already passed. Pick a later one.'); return; }
    setBusy('send'); setError('');
    try {
      const out = await scheduleCall({ deckId: deck.id, title: deck.title, start: startIso, minutes: form.minutes, guests: emails, note: form.note });
      setDone(out);
      onScheduled?.(out.call);
    } catch (err) { setError(err.message); } finally { setBusy(''); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(done.call.link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError('The link could not be copied.'); }
  };

  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="bd-modal sc-modal" role="dialog" aria-modal="true" aria-label="Schedule a call" onSubmit={submit}>
        <header>
          <span className="bd-modal-icon"><CalendarPlus size={16} /></span>
          <div><strong>Schedule a call</strong><span className="bd-muted small">{deck.title}</span></div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>

        {!status && !error && <div className="bd-loading"><Loader2 className="bd-spin" size={20} /></div>}

        {status && !status.configured && <p className="bd-muted">Calendar scheduling isn't switched on for this site yet. You can still press Start demo and send the guest link yourself.</p>}

        {status?.configured && !status.connected && (
          <div className="sc-connect">
            <GoogleMark size={40} />
            <strong>Connect your Google Calendar</strong>
            <p className="bd-muted">Bell adds the call to your calendar and Google emails your guests an invitation with their link. Move or delete it in Google Calendar any time.</p>
            <button type="button" className="bd-pill primary" onClick={connect} disabled={Boolean(busy)}>
              {busy === 'connect' ? <Loader2 className="bd-spin" size={15} /> : <CalendarCheck size={15} />} Connect Google Calendar
            </button>
          </div>
        )}

        {status?.connected && !done && (
          <>
            <label className="bd-proffield"><span>Who to invite</span>
              <input className="bd-input" value={form.guests} onChange={(e) => set({ guests: e.target.value })} placeholder="name@company.com, another@company.com" inputMode="email" autoComplete="off" autoFocus />
            </label>
            <div className="sc-row">
              <label className="bd-proffield"><span>Day</span><input className="bd-input" type="date" value={form.day} min={dayValue(new Date())} onChange={(e) => set({ day: e.target.value })} required /></label>
              <label className="bd-proffield"><span>Time ({zoneName(startIso ? start : undefined)})</span><input className="bd-input" type="time" step="300" value={form.time} onChange={(e) => set({ time: e.target.value })} required /></label>
            </div>
            <div className="bd-modes sc-lengths" role="radiogroup" aria-label="How long">
              {LENGTHS.map((m) => <button type="button" key={m} role="radio" aria-checked={form.minutes === m} className={form.minutes === m ? 'on' : ''} onClick={() => set({ minutes: m })}>{m} min</button>)}
            </div>
            <label className="bd-proffield"><span>A line for the invitation (optional)</span>
              <input className="bd-input" value={form.note} onChange={(e) => set({ note: e.target.value })} maxLength={600} placeholder="Looking forward to showing you around." />
            </label>
            {clash && <p className="sc-clash" role="status"><TriangleAlert size={15} /> You already have {clash} at that time.</p>}
            {error && <p className="bd-error" role="alert">{error}</p>}
            <div className="sc-foot">
              <button type="button" className="bd-pill small ghost" onClick={disconnect} disabled={Boolean(busy)}><Unplug size={14} /> Disconnect calendar</button>
              <button type="submit" className="bd-pill primary" disabled={Boolean(busy)}>
                {busy === 'send' ? <Loader2 className="bd-spin" size={15} /> : emails.length ? <Send size={15} /> : <CalendarPlus size={15} />} {emails.length ? 'Schedule and invite' : 'Add to my calendar'}
              </button>
            </div>
          </>
        )}

        {done && (
          <div className="sc-connect">
            <span className="sc-tick"><Check size={26} /></span>
            <strong>{whenText(done.call.start)}</strong>
            <p className="bd-muted">{done.invited ? `Google is emailing ${done.invited === 1 ? done.call.guests[0]?.email || 'your guest' : `your ${done.invited} guests`} an invitation with the link.` : 'It is on your calendar. Copy the guest link to send it yourself.'} Start the call from Upcoming calls in your studio.</p>
            <div className="sc-foot center">
              <button type="button" className="bd-pill" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy guest link'}</button>
              <button type="button" className="bd-pill primary" onClick={onClose}>Done</button>
            </div>
          </div>
        )}
        {error && !(status?.connected && !done) && <p className="bd-error" role="alert">{error}</p>}
      </form>
    </div>,
    document.body,
  );
}
