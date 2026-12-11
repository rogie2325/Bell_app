// The record switch in the call's dock (presenter only), and the notices around it.
import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Square, X } from 'lucide-react';
import { canRecord, dismissRecorder, startRecording, stopRecording, useRecorder } from './recorder';
import { clock } from './clock';
import './recording.css';

export default function RecordButton({ room, element, deckId, title }) {
  const { status, startedAt, note } = useRecorder();
  const [asking, setAsking] = useState(false);
  const [, tick] = useState(0);
  const box = useRef(null);
  const on = status === 'on';
  useEffect(() => {
    if (!on) return undefined;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [on]);
  useEffect(() => {
    if (status !== 'saved') return undefined;
    const t = setTimeout(dismissRecorder, 6000);
    return () => clearTimeout(t);
  }, [status]);
  useEffect(() => {
    if (!asking) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setAsking(false); };
    const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setAsking(false); } };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key, true); };
  }, [asking]);

  const able = canRecord();
  const begin = () => { setAsking(false); startRecording({ room, element: element.current, deckId, title }); };
  const press = () => { if (on) stopRecording(); else if (!['starting', 'saving'].includes(status)) { dismissRecorder(); setAsking((v) => !v); } };
  const busy = status === 'starting' || status === 'saving';
  const label = on ? 'Stop recording' : busy ? 'Recording is being saved' : 'Record this call';

  return (
    <span className="rc" ref={box}>
      <button type="button" role="switch" aria-checked={on} className={`dr-dock-btn rc-btn ${on ? 'recording' : ''}`} onClick={press} disabled={busy} aria-label={label} title={label}>
        {busy ? <Loader2 size={18} className="dr-spin" /> : on ? <><Square size={11} fill="currentColor" /><b>{clock((Date.now() - startedAt) / 1000)}</b></> : <i />}
      </button>
      {asking && (
        <div className="rc-ask" role="dialog" aria-label="Record this call">
          <strong>{able ? 'Record this call?' : 'Recording needs Chrome or Edge'}</strong>
          {able ? (
            <>
              <ul>
                <li><Check size={14} strokeWidth={3} /> Everyone sees that it’s being recorded</li>
                <li><Check size={14} strokeWidth={3} /> Your notes and panel are never in it</li>
                <li><Check size={14} strokeWidth={3} /> It’s saved to your account</li>
              </ul>
              <button type="button" className="rc-go" onClick={begin} autoFocus><i /> Start recording</button>
              <p>Your browser asks to share this tab. Choose Share.</p>
            </>
          ) : <p>Open Bell Live in Chrome or Edge on a computer to record.</p>}
        </div>
      )}
      {!asking && (status === 'saved' || status === 'error' || (status === 'saving' && note)) && (
        <div className="rc-ask rc-done" role="status">
          <span>{status === 'saved' ? <><Check size={15} strokeWidth={3} /> {note || 'Saved to your recordings.'}</> : note}</span>
          {status !== 'saving' && <button type="button" onClick={dismissRecorder} aria-label="Close"><X size={14} /></button>}
        </div>
      )}
    </span>
  );
}

// What everyone in the call sees for as long as it is recorded.
export const RecordingSign = ({ host }) => <div className="dr-badge rc-sign" role="status" title={host ? `${host} is recording this call` : 'You are recording this call'}><i /> <span className="rc-long">Recording</span><span className="rc-brief">REC</span></div>;

// Said once to a guest when it starts, or when they join a call already being recorded.
export function RecordingNotice({ host }) {
  const [seen, setSeen] = useState(false);
  if (seen) return null;
  return (
    <div className="rc-notice" role="alert">
      <i />
      <p><strong>{host || 'The presenter'} is recording this call.</strong> If you’d rather not be recorded, you can turn off your camera and microphone, or leave.</p>
      <button type="button" onClick={() => setSeen(true)}>OK</button>
    </div>
  );
}
