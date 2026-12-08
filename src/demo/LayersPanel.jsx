// The Layers tab: every piece on the slide in one list, like Figma or Canva.
// Your added pieces come first (front to back) and can be reordered,
// duplicated, hidden and deleted; the template's pieces follow and can be
// selected, hidden and brought back. Clicking a row selects that piece on the
// preview. Two columns so the list fits the cue card without scrolling.
import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Image as ImageIcon, Smile, Square, Trash2, Type } from 'lucide-react';
import { cleanLook } from '../presentation/look';
import { LAYER_LABELS } from './layerFactory';
import { LOCKED } from './pick';
import { EASE, gsap, reduced, useGSAP } from './motion';

const TYPE_ICON = { text: Type, shape: Square, image: ImageIcon, icon: Smile };

// The template's named pieces as they are on the preview right now.
function useTemplatePieces(cueKey) {
  const [list, setList] = useState([]);
  useEffect(() => {
    const read = () => {
      const seen = new Set();
      const out = [];
      document.querySelectorAll('.bd-slide-click [data-part]').forEach((el) => {
        const id = el.dataset.part;
        if (seen.has(id) || el.dataset.edit === 'layer') return;
        // a chart's bars are one piece
        const lock = LOCKED.find(([re]) => re.test(id));
        if (lock) { if (!seen.has(lock[1].part)) { seen.add(lock[1].part); out.push(lock[1]); } return; }
        seen.add(id);
        out.push({ part: id, caps: el.dataset.edit, label: el.dataset.label || id });
      });
      setList((prev) => (prev.length === out.length && prev.every((p, i) => p.part === out[i].part && p.label === out[i].label) ? prev : out));
    };
    read();
    const t = setInterval(read, 700);
    return () => clearInterval(t);
  }, [cueKey]);
  return list;
}

export default function LayersPanel({ cue, piece, picks = [], onPiece, onChange }) {
  const look = cue.look || {};
  const layers = look.layers || [];
  const named = useTemplatePieces(cue.id);
  // pieces picked by position (not named by the template) that have settings
  const picked = Object.entries(look.parts || {}).filter(([, p]) => p.sel).map(([id, p]) => ({ part: id, caps: p.fill ? 'color shape' : 'text', label: p.name || 'Picked piece', sel: p.sel, fill: p.fill, inl: p.inl }));
  const setLayers = (next) => onChange(cleanLook({ ...look, layers: next }));
  const setPart = (id, patch, extra = {}) => onChange(cleanLook({ ...look, parts: { ...(look.parts || {}), [id]: { ...extra, ...(look.parts?.[id] || {}), ...patch } } }));
  const sel = piece?.part;
  const on = new Set(picks.map((p) => p.part));

  // Cmd+D duplicates the selected added piece
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'd') return;
      const i = layers.findIndex((l) => l.id === sel);
      if (i < 0) return;
      e.preventDefault();
      duplicate(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= layers.length) return;
    const next = [...layers];
    [next[i], next[j]] = [next[j], next[i]];
    setLayers(next);
  };
  const duplicate = (i) => {
    const l = layers[i];
    const copy = { ...l, id: `l${Math.random().toString(36).slice(2, 8)}`, x: l.x + 30, y: l.y + 30 };
    const next = [...layers];
    next.splice(i + 1, 0, copy);
    setLayers(next);
    onPiece({ part: copy.id, caps: 'layer', label: LAYER_LABELS[copy.type] });
  };
  const remove = (i) => {
    if (layers[i].id === sel) onPiece(null);
    setLayers(layers.filter((_, j) => j !== i));
  };

  // front-most first, like a design tool's layer list
  const added = layers.map((l, i) => ({ l, i })).reverse();
  const template = [...named, ...picked.filter((p) => !named.some((n) => n.part === p.part))];

  // rows that were not in the list before come in: a few at once settle in
  // with a stagger, a single new one (added or duplicated) pops
  const rootRef = useRef(null);
  const seen = useRef(null);
  const rowKey = [...added.map(({ l }) => l.id), ...template.map((p) => p.part)].join('|');
  useGSAP(() => {
    const el = rootRef.current;
    const before = seen.current;
    seen.current = new Set(rowKey.split('|'));
    if (!el || reduced()) return;
    const rows = [...el.querySelectorAll('.bd-layer')];
    const fresh = before ? rows.filter((r) => !before.has(r.dataset.row)) : rows;
    if (!fresh.length) return;
    const few = fresh.length <= 2;
    gsap.fromTo(fresh, { autoAlpha: 0, scale: few ? 0.8 : 0.94 }, {
      autoAlpha: 1, scale: 1, duration: few ? 0.5 : 0.4, ease: few ? EASE.spring : EASE.out, stagger: few ? 0.05 : 0.018,
      clearProps: 'opacity,visibility,transform',
    });
    // StrictMode replays the mount: restore so the replay animates too
    return () => { seen.current = before; };
  }, { dependencies: [rowKey], scope: rootRef });

  return (
    <div ref={rootRef} className="bd-layers">
      {added.length > 0 && <span className="bd-layers-head">Added by you</span>}
      <div className="bd-layers-grid">
        {added.map(({ l, i }) => {
          const Icon = TYPE_ICON[l.type] || Square;
          const name = l.type === 'text' ? l.text.split('\n')[0].slice(0, 24) || 'Text' : LAYER_LABELS[l.type];
          return (
            <div key={l.id} data-row={l.id} className={`bd-layer ${on.has(l.id) ? 'on' : ''} ${l.hidden ? 'off' : ''}`}>
              <button type="button" className="bd-layer-name" onClick={(e) => onPiece({ part: l.id, caps: 'layer', label: LAYER_LABELS[l.type] }, { add: e.shiftKey })} title={name}>
                <Icon size={13} /><span>{name}</span>
              </button>
              <span className="bd-layer-tools">
                <button type="button" onClick={() => move(i, 1)} disabled={i === layers.length - 1} aria-label="Bring forward" title="Bring forward"><ArrowUp size={12} /></button>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Send backward" title="Send backward"><ArrowDown size={12} /></button>
                <button type="button" onClick={() => duplicate(i)} aria-label="Duplicate" title="Duplicate (Cmd+D)"><Copy size={12} /></button>
                <button type="button" onClick={() => setLayers(layers.map((x, j) => (j === i ? { ...x, hidden: !x.hidden } : x)))} aria-label={l.hidden ? 'Show' : 'Hide'} title={l.hidden ? 'Show' : 'Hide'}>{l.hidden ? <EyeOff size={12} /> : <Eye size={12} />}</button>
                <button type="button" onClick={() => remove(i)} aria-label="Delete" title="Delete"><Trash2 size={12} /></button>
              </span>
            </div>
          );
        })}
      </div>

      <span className="bd-layers-head">On the template</span>
      <div className="bd-layers-grid">
        {template.map((p) => {
          const hidden = Boolean(look.parts?.[p.part]?.hidden);
          const Icon = /\btext\b/.test(p.caps || '') ? Type : /\bphoto\b/.test(p.caps || '') ? ImageIcon : Square;
          return (
            <div key={p.part} data-row={p.part} className={`bd-layer ${on.has(p.part) ? 'on' : ''} ${hidden ? 'off' : ''}`}>
              <button type="button" className="bd-layer-name" onClick={(e) => onPiece(p, { add: e.shiftKey })} title={p.label}>
                <Icon size={13} /><span>{p.label}</span>
              </button>
              <span className="bd-layer-tools">
                <button type="button" onClick={() => setPart(p.part, { hidden: !hidden }, p.sel ? { sel: p.sel, fill: p.fill || undefined, inl: p.inl || undefined, name: p.label } : {})} aria-label={hidden ? 'Show' : 'Hide'} title={hidden ? 'Show' : 'Hide'}>
                  {hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                </button>
              </span>
            </div>
          );
        })}
      </div>
      <p className="bd-muted small">Click a row or the slide to select. Drag on the slide to move, pull a corner to resize. Shift-click to select several, then Group in Design. Cmd+Z undoes, Cmd+D duplicates, Delete removes.</p>
    </div>
  );
}
