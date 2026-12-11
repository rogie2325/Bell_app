// The studio: set up a live before it starts. A live starts with friends by
// default; it can go public now or any time later from inside the live.
import React, { useState } from 'react';
import { Radio, X } from 'lucide-react';
import { VIS } from './visibility';
import { INTERESTS } from './places';


export default function Studio({ onStart, onClose, busy = false, error = '', children }) {
  const [title, setTitle] = useState('');
  const [visibility, setVisibility] = useState('friends');
  const [interest, setInterest] = useState('');
  const V = VIS[visibility];
  return (
    <div className="lx-studio" role="dialog" aria-modal="true" aria-labelledby="lx-studio-h">
      <div className="lx-studio-card">
        <div className="lx-studio-top">
          <h2 id="lx-studio-h">Your studio</h2>
          <button type="button" className="lx-btn icon" aria-label="Close the studio" onClick={onClose}><X size={18} aria-hidden="true" /></button>
        </div>
        {children}
        <label htmlFor="lx-studio-title" className="lx-sr">Title of your live</label>
        <input id="lx-studio-title" className="lx-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="What's your live about?" autoComplete="off" />
        <div className="lx-tags" role="radiogroup" aria-label="What it's about">
          {INTERESTS.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={interest === t} className={interest === t ? 'on' : ''} onClick={() => setInterest(interest === t ? '' : t)}>{t}</button>
          ))}
        </div>
        <div className="lx-seg" role="radiogroup" aria-label="Who can watch">
          {Object.entries(VIS).map(([id, { Icon, label }]) => (
            <button key={id} type="button" role="radio" aria-checked={visibility === id} className={visibility === id ? `on ${id}` : ''} onClick={() => setVisibility(id)}>
              <Icon size={16} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
        <p className="lx-note" style={{ margin: 0 }}><V.Icon size={15} color={visibility === 'public' ? '#22d3ee' : '#a78bfa'} aria-hidden="true" />{V.line}</p>
        {error && <p className="lx-err" role="alert" style={{ margin: 0 }}>{error}</p>}
        <button type="button" className="lx-btn primary lx-big" disabled={busy} onClick={() => onStart({ title: title.trim() || 'My live', visibility, interest })}>
          <Radio size={20} aria-hidden="true" />{busy ? 'Starting' : 'Go live'}
        </button>
      </div>
    </div>
  );
}

// the pill in a live that shows who can watch, and lets the host switch it
export function VisibilityPill({ visibility, isHost, onSwitch }) {
  const V = VIS[visibility] || VIS.friends;
  const content = <><V.Icon size={13} aria-hidden="true" />{V.label}</>;
  if (!isHost) return <span className={`lx-vis ${visibility}`}>{content}</span>;
  const next = visibility === 'public' ? 'friends' : 'public';
  return (
    <button type="button" className={`lx-vis ${visibility}`} onClick={() => onSwitch(next)} aria-label={visibility === 'public' ? 'Public. Tap to make it friends only' : 'Friends only. Tap to make it public'}>
      {content}
    </button>
  );
}
