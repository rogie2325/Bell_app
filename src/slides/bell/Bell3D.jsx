// The 3D bell on a slide: a real button, so it can be clicked, tapped or
// pressed with the keyboard. Thumbnails and browsers without WebGL get the flat
// mark instead. three.js loads only when a slide with a bell is shown.
import React, { memo, useEffect, useRef, useState } from 'react';
import { loadChime, onRing, playChime, ringLocal } from './ring';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Flat({ size }) {
  return <img src="/brand/bell-mark.svg" alt="" style={{ width: size, height: size, display: 'block' }} />;
}

// `bleed` draws past the button's edges (a share of its size), so a small bell can
// swing and send its sound waves without taking more room on the page.
function Bell3D({ kind, count, x = 0, y = 0, w, h, still = false, hint = true, bleed = 0 }) {
  const canvas = useRef(null);
  const api = useRef(null);
  const [state, setState] = useState('loading'); // loading | ready | flat
  const [rung, setRung] = useState(false);

  useEffect(() => {
    if (still) return undefined;
    let live = true;
    loadChime();
    import('./bellScene').then(({ createBellScene }) => {
      if (!live || !canvas.current) return;
      api.current = createBellScene(canvas.current, { kind, count, still: reducedMotion(), onReady: () => setState('ready') });
    }).catch(() => { if (live) setState('flat'); });
    const off = onRing(() => { api.current?.ring(); playChime(); setRung(true); });
    return () => { live = false; off(); api.current?.dispose(); api.current = null; };
  }, [kind, count, still]);

  // the bell leans toward the pointer wherever it is on the page
  useEffect(() => {
    if (still) return undefined;
    const point = (e) => api.current?.aim((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener('pointermove', point, { passive: true });
    return () => window.removeEventListener('pointermove', point);
  }, [still]);

  const flat = typeof w === 'number' ? Math.min(w, h) * 0.6 : '70%';
  if (still) return <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, display: 'grid', placeItems: 'center' }}><Flat size={flat} /></div>;
  return (
    <button type="button" data-bell="" aria-label="Ring the bell" onClick={(e) => { e.stopPropagation(); ringLocal(); }}
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, padding: 0, margin: 0, border: 0, background: 'transparent', cursor: 'pointer', borderRadius: 60, touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent', pointerEvents: 'auto' }}>
      {state === 'flat'
        ? <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><Flat size={flat} /></span>
        : <canvas ref={canvas} aria-hidden="true" style={{ position: 'absolute', left: `${-bleed * 100}%`, top: `${-bleed * 100}%`, width: `${100 + bleed * 200}%`, height: `${100 + bleed * 200}%`, maxWidth: 'none', display: 'block', pointerEvents: 'none', opacity: state === 'ready' ? 1 : 0, transition: 'opacity 0.5s ease' }} />}
      {hint && (
        <span style={{ position: 'absolute', left: '50%', bottom: 4, translate: '-50% 0', padding: '10px 24px', borderRadius: 999, fontSize: 22, fontWeight: 600, whiteSpace: 'nowrap', color: '#3a3f5c', background: 'rgba(255, 255, 255, 0.72)', boxShadow: '0 10px 34px rgba(76, 29, 149, 0.12)', opacity: rung || state === 'loading' ? 0 : 1, transition: 'opacity 0.4s ease', pointerEvents: 'none' }}>
          Tap the bell
        </span>
      )}
    </button>
  );
}
export default memo(Bell3D);
