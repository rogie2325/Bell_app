// A live, light-theme render of one cue: the same 3D stage and copy guests see.
import React, { useEffect, useRef, useState } from 'react';
import { StageScene } from '../presentation/StageScene';
import { iconImage } from '../presentation/iconImages';
import CollabBadge from './CollabBadge';

export function StatNumber({ value, prefix = '', suffix = '' }) {
  const [shown, setShown] = useState(0);
  const decimals = String(value).split('.')[1]?.length || 0;
  useEffect(() => {
    let raf;
    const start = performance.now();
    const tick = (n) => {
      const k = Math.min(1, (n - start) / 1600);
      setShown(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="dr-stat-num">{prefix}{shown.toFixed(decimals)}{suffix}</span>;
}

export function CueCopy({ cue, collab = null }) {
  return (
    <div className="dr-copy" key={cue.id + cue.title}>
      {collab && <CollabBadge collab={collab} size="lg" />}
      {cue.eyebrow && <span className="dr-tag">{cue.eyebrow}</span>}
      <h2>{cue.title}</h2>
      {cue.stat && Number.isFinite(cue.stat.value) && (
        <div className="dr-stat">
          <StatNumber {...cue.stat} />
          {cue.stat.label && <span>{cue.stat.label}</span>}
        </div>
      )}
      {cue.body && <p>{cue.body}</p>}
    </div>
  );
}

// Drives a StageScene from React props. `level` is a function returning 0..1.
export function StageCanvas({ cue, mode, level, insetRight = 0, theme = 'light', brand = null }) {
  const canvasRef = useRef(null);
  const labelsRef = useRef(null);
  const sceneRef = useRef(null);
  const lastKey = useRef('');
  const brandKey = brand ? `${brand.primary}${brand.accent}${brand.secondary}` : '';
  useEffect(() => {
    const scene = new StageScene(canvasRef.current, labelsRef.current, { theme, brand, iconImage });
    sceneRef.current = scene;
    lastKey.current = '';
    return () => { scene.dispose(); sceneRef.current = null; };
  }, [theme, brandKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sceneRef.current?.setInsetRight(insetRight); }, [insetRight]);
  // re-key on content so edits in the studio replay the visual
  const key = cue ? JSON.stringify(cue) : '';
  useEffect(() => {
    if (!sceneRef.current) return;
    const k = `${mode}|${key}|${brandKey}`;
    if (k === lastKey.current) return;
    lastKey.current = k;
    sceneRef.current.setCue(null, 'talk');
    if (cue && mode === 'present') sceneRef.current.setCue({ ...cue, id: `${cue.id}:${key.length}:${hash(key)}` }, 'present');
  }, [key, mode, brandKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!level) return undefined;
    const id = setInterval(() => sceneRef.current?.setLevel(level()), 50);
    return () => clearInterval(id);
  }, [level]);
  return (
    <>
      <canvas ref={canvasRef} className="dr-canvas" />
      <div ref={labelsRef} className="dr-labels" />
    </>
  );
}

const hash = (s) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
};
