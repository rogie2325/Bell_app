// Live preview before the demo: the whole deck full screen, exactly as guests
// will see it in the call (same layout, animations and edits), with your notes
// underneath. Arrow keys or Space step through it, Escape closes, and Start
// demo goes straight to the room.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { SlidePlayer } from '../slides/SlidePlayer';
import { gsap, useGSAP, EASE, DUR, reduced, magnetic } from './motion';
import './motion-studio.css';

export default function LivePreview({ cues, start = 0, slideProps, onClose, onStart }) {
  const [i, setI] = useState(Math.max(0, Math.min(start, cues.length - 1)));
  const cue = cues[i];
  const go = (d) => setI((n) => Math.max(0, Math.min(cues.length - 1, n + d)));
  const rootRef = useRef(null);
  const startRef = useRef(null);
  const prevI = useRef(i);

  // opening: the backdrop fades, the slide scales up into place, bar and notes follow
  useGSAP(() => {
    if (!rootRef.current) return undefined;
    if (!reduced()) {
      gsap.timeline({ defaults: { ease: EASE.out } })
        .from(rootRef.current, { autoAlpha: 0, duration: DUR.sm, ease: EASE.soft })
        .from('.bd-live-frame', { autoAlpha: 0, scale: 0.94, y: 18, duration: DUR.lg, clearProps: 'transform' }, '<0.05')
        .from('.bd-live-bar > *', { autoAlpha: 0, y: -10, duration: DUR.md, stagger: 0.05, clearProps: 'transform' }, '<0.1')
        .from('.bd-live-notes', { autoAlpha: 0, y: 12, duration: DUR.md, clearProps: 'transform' }, '<0.05');
    }
    return magnetic(startRef.current);
  }, { scope: rootRef });

  // stepping cues: the slide slides a touch in the direction of travel and the notes swap
  useGSAP(() => {
    const before = prevI.current;
    prevI.current = i;
    if (before !== i && !reduced()) {
      const d = i > before ? 1 : -1;
      gsap.fromTo('.bd-live-frame', { autoAlpha: 0.4, x: 16 * d, scale: 0.985 }, { autoAlpha: 1, x: 0, scale: 1, duration: DUR.md, ease: EASE.out, overwrite: 'auto', clearProps: 'transform' });
      gsap.fromTo('.bd-live-notes > strong, .bd-live-notes > span:not(.bd-live-keys)', { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: DUR.sm, ease: EASE.soft, stagger: 0.04, overwrite: 'auto', clearProps: 'transform' });
    }
    return () => { prevI.current = before; };
  }, { scope: rootRef, dependencies: [i] });

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cue) return null;
  return createPortal(
    <div className="bd-live" ref={rootRef} role="dialog" aria-modal="true" aria-label="Live preview">
      <header className="bd-live-bar">
        <span className="bd-live-tag"><i /> Live preview</span>
        <span className="bd-live-count">Cue {i + 1} of {cues.length}</span>
        <span className="bd-live-actions">
          <button type="button" className="bd-pill small" onClick={() => go(-1)} disabled={i === 0} aria-label="Previous cue"><ChevronLeft size={16} /></button>
          <button type="button" className="bd-pill small" onClick={() => go(1)} disabled={i === cues.length - 1} aria-label="Next cue"><ChevronRight size={16} /></button>
          <button type="button" ref={startRef} className="bd-pill small primary bd-magnetic" onClick={onStart}><Play size={15} /> Start demo</button>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close preview"><X size={17} /></button>
        </span>
      </header>
      <div className="bd-live-stage">
        <div className="bd-live-frame" onClick={() => go(1)} title="Click or press the right arrow for the next cue">
          <SlidePlayer playKey={`live-${i}-${cue.id}`} inputProps={slideProps(cue, i)} />
        </div>
      </div>
      <footer className="bd-live-notes">
        <strong>{cue.title || 'Untitled cue'}</strong>
        <span>{cue.notes || 'No notes for this cue.'}</span>
        <span className="bd-live-keys">Right arrow or Space for next, Left for back, Escape to close</span>
      </footer>
    </div>,
    document.body,
  );
}
