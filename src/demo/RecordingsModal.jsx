// Your recorded calls: watch, download or delete them.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, CircleDot, Download, Loader2, Play, Trash2, X } from 'lucide-react';
import { postJson } from './api';
import { clock } from './clock';
import './recording.css';

const PAGE = 4;
const ask = (action, body = {}) => postJson('/api/recordings', { action, ...body });
const size = (b) => (b >= 1e9 ? `${(b / 1073741824).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1048576))} MB`);
const when = (iso) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

// The parts, in order, as one video. Several at a time, with progress from 0 to 1.
async function load(id, onPart, signal) {
  const { parts, mime, title } = await ask('open', { id });
  const blobs = Array(parts.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < parts.length) {
      const n = next;
      next += 1;
      const res = await fetch(parts[n], { signal });
      if (!res.ok) throw new Error('Part of this recording could not be loaded. Try again.');
      blobs[n] = await res.blob();
      done += 1;
      onPart(done / parts.length);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { url: URL.createObjectURL(new Blob(blobs, { type: mime })), name: `${title.replace(/[^\w\s-]+/g, '').trim().slice(0, 60) || 'Bell Live call'}.${mime.endsWith('mp4') ? 'mp4' : 'webm'}` };
}

export default function RecordingsModal({ onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(null); // { id, for, part }
  const [open, setOpen] = useState(null); // { id, title, url, name }
  const [sure, setSure] = useState('');
  const stop = useRef(null);
  const refresh = useCallback(() => ask('list').then(setData), []);
  useEffect(() => { refresh().catch((e) => setError(e.message)); }, [refresh]);
  useEffect(() => () => { stop.current?.abort(); }, []);
  useEffect(() => () => { if (open) URL.revokeObjectURL(open.url); }, [open]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { if (open) setOpen(null); else onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  const get = async (r, use) => {
    if (busy) return;
    setError('');
    stop.current = new AbortController();
    setBusy({ id: r.id, for: use, part: 0 });
    try {
      const file = await load(r.id, (part) => setBusy({ id: r.id, for: use, part }), stop.current.signal);
      if (use === 'watch') setOpen({ id: r.id, title: r.title, ...file });
      else {
        const a = document.createElement('a');
        a.href = file.url; a.download = file.name; a.click();
        setTimeout(() => URL.revokeObjectURL(file.url), 60000);
      }
    } catch (e) { if (e.name !== 'AbortError') setError(e.message); } finally { setBusy(null); }
  };
  const remove = async (r) => {
    if (sure !== r.id) { setSure(r.id); setTimeout(() => setSure((s) => (s === r.id ? '' : s)), 3500); return; }
    setSure('');
    setBusy({ id: r.id, for: 'remove', part: 0 });
    setError('');
    try { await ask('remove', { id: r.id }); await refresh(); } catch (e) { setError(e.message); } finally { setBusy(null); }
  };

  const list = data?.recordings || [];
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const at = Math.min(page, pages - 1);
  const full = data ? Math.min(1, data.used / Math.max(1, data.limit)) : 0;

  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`bd-modal rl ${open ? 'watching' : ''}`} role="dialog" aria-modal="true" aria-label="Recordings">
        <header>
          <span className="bd-modal-icon"><CircleDot size={16} /></span>
          <div><strong>{open ? open.title : 'Recordings'}</strong><span className="bd-muted small">{open ? 'Only you can see this' : 'Calls you recorded, saved to your account'}</span></div>
          {open && <button type="button" className="bd-pill small" onClick={() => setOpen(null)}><ChevronLeft size={15} /> All</button>}
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>
        {open ? <video className="rl-video" src={open.url} controls autoPlay playsInline
          onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.duration === Infinity) { v.currentTime = 1e7; v.addEventListener('seeked', () => { v.currentTime = 0; }, { once: true }); } }} />
          : (
            <>
              {!data && !error && <div className="bd-loading"><Loader2 className="bd-spin" size={20} /></div>}
              {data && !list.length && <div className="sc-connect"><CircleDot size={30} aria-hidden="true" /><strong>No recordings yet</strong><p className="bd-muted">In a call, press the red dot beside the camera and microphone buttons.</p></div>}
              {list.length > 0 && (
                <ul className="rl-list">
                  {list.slice(at * PAGE, at * PAGE + PAGE).map((r) => {
                    const mine = busy?.id === r.id ? busy : null;
                    return (
                      <li key={r.id}>
                        <button type="button" className="rl-play" onClick={() => get(r, 'watch')} disabled={Boolean(busy)} aria-label={`Watch ${r.title}`}>{mine?.for === 'watch' ? <Loader2 className="bd-spin" size={17} /> : <Play size={17} fill="currentColor" />}</button>
                        <div><strong title={r.title}>{r.title}</strong><span>{mine && mine.for !== 'remove' ? `Getting it ready, ${Math.round(mine.part * 100)}%` : `${when(r.at)} · ${clock(r.seconds)} · ${size(r.bytes)}`}</span></div>
                        <button type="button" className="bd-icon" onClick={() => get(r, 'save')} disabled={Boolean(busy)} aria-label={`Download ${r.title}`} title="Download">{mine?.for === 'save' ? <Loader2 className="bd-spin" size={15} /> : <Download size={16} />}</button>
                        <button type="button" className={`bd-icon ${sure === r.id ? 'confirm' : ''}`} onClick={() => remove(r)} disabled={Boolean(busy)} aria-label={`${sure === r.id ? 'Confirm: delete' : 'Delete'} ${r.title}`} title={sure === r.id ? 'Press again to delete it for good' : 'Delete'}>{mine?.for === 'remove' ? <Loader2 className="bd-spin" size={15} /> : <Trash2 size={16} />}</button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {data && (
                <div className="rl-foot">
                  <div className="ai-meter" role="meter" aria-label="Recording space used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(full * 100)}>
                    <span>{size(data.used)} of {size(data.limit)} used</span><i><u style={{ width: `${full * 100}%` }} className={full > 0.9 ? 'high' : ''} /></i>
                  </div>
                  {pages > 1 && <span className="bd-invite-pager"><button type="button" className="bd-icon" onClick={() => setPage(at - 1)} disabled={at <= 0} aria-label="Newer"><ChevronLeft size={15} /></button><span className="bd-muted small">{at + 1} of {pages}</span><button type="button" className="bd-icon" onClick={() => setPage(at + 1)} disabled={at >= pages - 1} aria-label="Older"><ChevronRight size={15} /></button></span>}
                </div>
              )}
            </>
          )}
        {error && <p className="bd-error" role="alert">{error}</p>}
      </div>
    </div>,
    document.body,
  );
}
