// Bring in what was said on an earlier call from the note taker the presenter
// already uses. Pick the meeting; AI fills the empty prospect fields from it.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Loader2, NotebookPen, Search, Sparkles, Unplug, X } from 'lucide-react';
import { postJson } from './api';
import { whenText } from './calendar';
import './schedule.css';

const PAGE = 5;
const ask = (action, body = {}) => postJson('/api/notes', { action, ...body });

export default function NotesPicker({ onClose, onPick }) {
  const [status, setStatus] = useState(null);
  const [at, setAt] = useState(null); // which connected note taker
  const [search, setSearch] = useState('');
  const [meetings, setMeetings] = useState(null);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const refresh = async () => {
    const st = await ask('status');
    setStatus(st);
    setAt((now) => st.connections.find((c) => c.id === now?.id) || st.connections[0] || null);
  };
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  useEffect(() => {
    if (!at) return undefined;
    let live = true;
    setMeetings(null);
    const t = setTimeout(() => ask('list', { connectionId: at.id, search }).then((r) => { if (live) { setMeetings(r.meetings); setPage(0); setError(''); } }).catch((e) => { if (live) { setMeetings([]); setError(e.message); } }), search ? 350 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [at, search]);

  const connect = async () => {
    setBusy('connect'); setError('');
    try {
      const { token } = await ask('session');
      const { default: Nango } = await import('@nangohq/frontend');
      const ui = new Nango().openConnectUI({
        sessionToken: token,
        onEvent: (event) => {
          if (event.type === 'connect') { ui?.close?.(); refresh().catch((e) => setError(e.message)); setBusy(''); }
          if (event.type === 'error') setError(event.payload?.errorMessage || 'That did not connect. Check the key and try again.');
          if (event.type === 'close') setBusy('');
        },
      });
    } catch (e) { setError(e.message); setBusy(''); }
  };
  const disconnect = async () => {
    setBusy('disconnect'); setError('');
    try { await ask('disconnect', { connectionId: at.id }); setMeetings(null); await refresh(); } catch (e) { setError(e.message); } finally { setBusy(''); }
  };
  const use = async (m) => {
    setBusy(m.id); setError('');
    try {
      const { prospect } = await ask('use', { connectionId: at.id, id: m.id, title: m.title });
      onPick(prospect, `${m.title} in ${at.name}`);
    } catch (e) { setError(e.message); setBusy(''); }
  };
  const pages = Math.max(1, Math.ceil((meetings?.length || 0) / PAGE));

  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bd-modal sc-modal" role="dialog" aria-modal="true" aria-label="Import meeting notes">
        <header>
          <span className="bd-modal-icon"><NotebookPen size={16} /></span>
          <div><strong>Import meeting notes</strong><span className="bd-muted small">From Fireflies, Fathom or Granola</span></div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>
        {!status && !error && <div className="bd-loading"><Loader2 className="bd-spin" size={20} /></div>}
        {status && !status.configured && <p className="bd-muted">Note takers aren&apos;t switched on for this site yet. You can paste notes under Notes, or upload them as a text file in Your material.</p>}
        {status?.configured && !at && (
          <div className="sc-connect">
            <strong>Connect your note taker</strong>
            <p className="bd-muted">Pick an earlier call with this prospect and Bell fills in their problems, goals and what was promised. You need an API key from your note taker&apos;s settings.</p>
            <button type="button" className="bd-pill primary" onClick={connect} disabled={Boolean(busy)}>{busy ? <Loader2 className="bd-spin" size={15} /> : <NotebookPen size={15} />} Connect</button>
          </div>
        )}
        {at && (
          <>
            {status.connections.length > 1 && (
              <div className="bd-modes sc-lengths" role="tablist" aria-label="Note taker">
                {status.connections.map((c) => <button type="button" key={c.id} role="tab" aria-selected={c.id === at.id} className={c.id === at.id ? 'on' : ''} onClick={() => { setAt(c); setSearch(''); }}>{c.name}</button>)}
              </div>
            )}
            <label className="nt-search"><Search size={16} aria-hidden="true" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search your ${at.name} meetings`} aria-label="Search meetings" autoFocus /></label>
            <div className="nt-list">
              {!meetings && <div className="bd-loading"><Loader2 className="bd-spin" size={20} /></div>}
              {meetings && !meetings.length && !error && <p className="bd-muted">{search ? 'No meeting matches that.' : `No meetings in ${at.name} yet.`}</p>}
              {(meetings || []).slice(page * PAGE, page * PAGE + PAGE).map((m) => (
                <button type="button" key={m.id} className="nt-meeting" onClick={() => use(m)} disabled={Boolean(busy)}>
                  <span><strong>{m.title}</strong><em>{[m.at && whenText(m.at), m.people.slice(0, 3).join(', ')].filter(Boolean).join(' · ')}</em></span>
                  {busy === m.id ? <><Loader2 className="bd-spin" size={16} /> Reading</> : <><Sparkles size={15} /> Use</>}
                </button>
              ))}
            </div>
            <div className="sc-foot">
              <span>
                <button type="button" className="bd-pill small ghost" onClick={disconnect} disabled={Boolean(busy)}><Unplug size={14} /> Disconnect {at.name}</button>
                {status.connections.length < 3 && <button type="button" className="bd-pill small ghost" onClick={connect} disabled={Boolean(busy)}>Add another</button>}
              </span>
              {pages > 1 && <span className="bd-invite-pager"><button type="button" className="bd-icon" onClick={() => setPage(page - 1)} disabled={page <= 0} aria-label="Newer meetings"><ChevronLeft size={15} /></button><span className="bd-muted small">{page + 1} of {pages}</span><button type="button" className="bd-icon" onClick={() => setPage(page + 1)} disabled={page >= pages - 1} aria-label="Older meetings"><ChevronRight size={15} /></button></span>}
            </div>
          </>
        )}
        {error && <p className="bd-error" role="alert">{error}</p>}
      </div>
    </div>,
    document.body,
  );
}
