// The presenter's side panel inside Zoom or Meet: only the presenter sees it.
// Cues (notes, back, present, next, jump strip) and Bella, plus the one button
// that puts the demo in front of the call.
import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, MessagesSquare, MonitorUp, MonitorX, Presentation, Sparkles } from 'lucide-react';
import { SAMPLE, QUICK } from './sampleDeck';

export default function Panel({ platform, state, setState, onStage, onShow, onStop, busy, error }) {
  const [tab, setTab] = useState('cues');
  const count = SAMPLE.cues.length;
  const cue = SAMPLE.cues[state.index];
  const talk = state.mode === 'talk';
  const next = () => setState((s) => (s.mode === 'talk' ? { ...s, mode: 'present' } : { ...s, index: Math.min(count - 1, s.index + 1) }));
  const prev = () => setState((s) => ({ ...s, mode: 'present', index: Math.max(0, s.index - 1) }));

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const showLabel = platform === 'zoom' ? 'Show on my camera' : 'Show to everyone';
  return (
    <aside className="ba-panel">
      <header className="ba-head">
        <div className="ba-you">
          <span className="ba-avatar">{SAMPLE.collab.presenterName[0]}</span>
          <span className={`ba-dot${onStage ? ' live' : ''}`} />
          <b>{onStage ? 'On stage' : 'Only you see this'}</b>
        </div>
        <div className="ba-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'cues'} className={tab === 'cues' ? 'on' : ''} onClick={() => setTab('cues')}><Presentation size={15} /> Cues</button>
          <button type="button" role="tab" aria-selected={tab === 'bella'} className={tab === 'bella' ? 'on' : ''} onClick={() => setTab('bella')}><Sparkles size={15} /> Bella</button>
        </div>
      </header>

      {tab === 'cues' ? (
        <div className="ba-body">
          <button type="button" className={`ba-stagebtn${onStage ? ' on' : ''}`} onClick={onStage ? onStop : onShow} disabled={busy}>
            {onStage ? <MonitorX size={18} /> : <MonitorUp size={18} />}
            {onStage ? 'Stop showing' : showLabel}
          </button>
          {error && <p className="ba-error">{error}</p>}

          <div className="ba-cue">
            <span className="ba-tag">{String(state.index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</span>
            <h3>{talk ? 'Ready when you are' : cue.title}</h3>
            <p>{talk ? `Up first: ${cue.title}` : cue.notes}</p>
          </div>

          <div className="ba-controls">
            <button type="button" className="ba-icon" onClick={prev} aria-label="Previous cue"><ChevronLeft size={18} /></button>
            <button type="button" className="ba-present" onClick={() => setState((s) => ({ ...s, mode: talk ? 'present' : 'talk' }))}>
              {talk ? <Presentation size={16} /> : <MessagesSquare size={16} />}{talk ? 'Present' : 'Back to talk'}
            </button>
            <button type="button" className="ba-icon" onClick={next} aria-label="Next cue"><ChevronRight size={18} /></button>
          </div>

          <div className="ba-strip" role="list" aria-label="Jump to a cue">
            {SAMPLE.cues.map((c, i) => (
              <button type="button" role="listitem" key={c.id} title={c.title} onClick={() => setState((s) => ({ ...s, index: i, mode: 'present' }))}
                className={i === state.index ? (talk ? 'current' : 'active') : i < state.index ? 'done' : ''}>
                {String(i + 1).padStart(2, '0')}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <Bella free={state.free} />
      )}
    </aside>
  );
}

function Bella({ free }) {
  const [asked, setAsked] = useState([]);
  if (free) {
    return (
      <div className="ba-body ba-locked">
        <Lock size={22} />
        <b>Bella is on paid plans</b>
        <p>Answers to objections and next questions, right in this panel.</p>
      </div>
    );
  }
  return (
    <div className="ba-body ba-bella">
      <div className="ba-chat">
        {asked.length === 0 && <p className="ba-hint">Tap an ask. Only you see the answer.</p>}
        {asked.map((q) => (
          <React.Fragment key={q.id}>
            <div className="ba-msg me">{q.label}</div>
            <div className="ba-msg bella">{q.answer}</div>
          </React.Fragment>
        ))}
      </div>
      <div className="ba-quick">
        {QUICK.map((q) => (
          <button type="button" key={q.id} onClick={() => setAsked((a) => (a.some((x) => x.id === q.id) ? a : [...a, q]))}>{q.label}</button>
        ))}
      </div>
      <p className="ba-sample">Sample answers for this preview deck</p>
    </div>
  );
}
