// What guests chose in your calls: plan votes (a bar per plan) and the times
// they booked. One call at a time, picked from pill tabs, so nothing scrolls.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BarChart3, CalendarCheck, Loader2, X } from 'lucide-react';
import { EASE, gsap, reduced, useGSAP } from './motion';
import { listResults } from './api';
import './live-layer.css';

const when = (iso) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export default function ResultsModal({ deckId, title, onClose }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [call, setCall] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    listResults(deckId).then(setRows).catch((e) => setError(e.message || 'Could not load results'));
  }, [deckId]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // calls, newest first, each with its votes per cue and its bookings
  const calls = useMemo(() => {
    const by = new Map();
    (rows || []).forEach((r) => {
      const c = by.get(r.room) || { room: r.room, at: r.created_at, votes: new Map(), bookings: [] };
      if (r.created_at > c.at) c.at = r.created_at;
      if (r.kind === 'vote') {
        const v = c.votes.get(r.cue_index) || { title: r.cue_title, plans: new Map(), total: 0 };
        const p = v.plans.get(r.choice) || { label: r.label || `Plan ${r.choice + 1}`, names: [] };
        p.names.push(r.voter_name || 'Guest');
        v.plans.set(r.choice, p);
        v.total += 1;
        c.votes.set(r.cue_index, v);
      } else c.bookings.push(r);
      by.set(r.room, c);
    });
    return [...by.values()].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 6);
  }, [rows]);
  const shown = calls.find((c) => c.room === call) || calls[0];

  useGSAP(() => {
    if (reduced()) return;
    gsap.from('.rs-card', { autoAlpha: 0, y: 24, scale: 0.97, duration: 0.6, ease: EASE.out });
  }, { scope: ref });
  useGSAP(() => {
    if (!shown || reduced()) return;
    gsap.from('.rs-block', { autoAlpha: 0, y: 14, duration: 0.5, ease: EASE.out, stagger: 0.07 });
    gsap.from('.rs-fill', { scaleX: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06, delay: 0.1 });
  }, { scope: ref, dependencies: [shown?.room, rows?.length] });

  return createPortal(
    <div className="rs-scrim" ref={ref} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} role="dialog" aria-modal="true" aria-label="Call results">
      <div className="rs-card">
        <header className="rs-head">
          <span><BarChart3 size={17} /> Results{title ? <em>{title}</em> : null}</span>
          <button type="button" className="rs-x" onClick={onClose} aria-label="Close"><X size={17} /></button>
        </header>
        {error && <p className="rs-muted">{error}</p>}
        {!rows && !error && <p className="rs-muted"><Loader2 className="dr-spin" size={15} /> Loading</p>}
        {rows && !calls.length && <p className="rs-muted">No votes or bookings yet. In a call, guests can vote on pricing cards and pick a time on booking slides; what they choose shows up here.</p>}
        {calls.length > 1 && (
          <div className="rs-calls" role="tablist">
            {calls.map((c) => (
              <button type="button" role="tab" key={c.room} aria-selected={c.room === shown.room} className={c.room === shown.room ? 'on' : ''} onClick={() => setCall(c.room)}>{when(c.at)}</button>
            ))}
          </div>
        )}
        {shown && (
          <div className="rs-body">
            {[...shown.votes.entries()].map(([cue, v]) => (
              <section className="rs-block" key={cue}>
                <strong>{v.title || `Cue ${cue + 1}`}</strong>
                {[...v.plans.entries()].sort((a, b) => a[0] - b[0]).map(([i, p]) => (
                  <div className="rs-bar" key={i} title={p.names.join(', ')}>
                    <span className="rs-bar-label">{p.label}</span>
                    <span className="rs-track"><span className="rs-fill" style={{ width: `${(p.names.length / v.total) * 100}%` }} /></span>
                    <span className="rs-bar-n">{p.names.length}</span>
                  </div>
                ))}
                <span className="rs-muted small">{[...v.plans.values()].flatMap((p) => p.names.map((n) => `${n.split(' ')[0]}: ${p.label}`)).join(', ')}</span>
              </section>
            ))}
            {shown.bookings.length > 0 && (
              <section className="rs-block">
                <strong>Booked times</strong>
                {shown.bookings.map((b) => (
                  <div className="rs-booking" key={b.id}><CalendarCheck size={15} /><span>{b.voter_name || 'Guest'}</span><em>{b.label || `Slot ${b.choice + 1}`}</em></div>
                ))}
              </section>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
