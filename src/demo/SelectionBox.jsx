// The selection box on the slide preview, like a design tool. It wraps every
// selected piece (one, a Shift-click selection, or a group): drag to move
// them together, pull a corner to resize them together, arrow keys nudge
// (Shift for bigger steps), Delete removes, Escape deselects, Shift-click adds
// or removes the piece underneath, double-click picks inside a group. Moves
// are stored in slide units in the cue's look, so guests see the same layout.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { deletePieces, editable, isLayer, patchPieces } from './pieceEdits';

const CANVAS_W = 1700;

const elementsFor = (frame, p) => {
  if (p.part === 'chart') return [...frame.querySelectorAll('.bd-slide-click [data-part^="bar-"]')];
  if (p.part === 'steps') return [...frame.querySelectorAll('.bd-slide-click [data-part^="step-"]')];
  if (p.part === 'links') return [...frame.querySelectorAll('.bd-slide-click [data-part^="chip-"], .bd-slide-click [data-part="hub"], .bd-slide-click [data-part="phone"]')];
  const el = frame.querySelector(p.sel ? `.bd-slide-click ${p.sel}` : `.bd-slide-click [data-part="${CSS.escape(p.part)}"]`);
  return el ? [el] : [];
};
// A text piece's box is its layout area, often much taller than its words;
// select the lines of text themselves so the box hugs what you see.
const rectOf = (el) => {
  const edit = el.dataset?.edit || '';
  if (/\btext\b/.test(edit) && edit !== 'layer' && el.textContent.trim()) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    if (r.width > 2 && r.height > 2) return r;
  }
  return el.getBoundingClientRect();
};
const union = (rects) => {
  if (!rects.length) return null;
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  return { left, top, right: Math.max(...rects.map((r) => r.right)), bottom: Math.max(...rects.map((r) => r.bottom)) };
};

export default function SelectionBox({ frameRef, pieces, look, onLook, onClear, onDeep, onShiftPick }) {
  const [box, setBox] = useState(null);
  const lookRef = useRef(look);
  lookRef.current = look;
  const key = pieces.map((p) => p.part).join(',');
  const movable = pieces.some(editable);

  // follow the pieces (they animate in and move while dragged)
  useLayoutEffect(() => {
    let raf = 0;
    const tick = () => {
      const frame = frameRef.current;
      const root = frame?.querySelector('.bd-slide-click [data-template], .bd-slide-click [data-variant]');
      const u = frame && root ? union(pieces.flatMap((p) => elementsFor(frame, p)).map(rectOf)) : null;
      if (u) {
        const f = frame.getBoundingClientRect();
        const next = { left: u.left - f.left, top: u.top - f.top, width: u.right - u.left, height: u.bottom - u.top, ratio: root.getBoundingClientRect().width / CANVAS_W };
        setBox((b) => (b && Math.abs(b.left - next.left) < 0.5 && Math.abs(b.top - next.top) < 0.5 && Math.abs(b.width - next.width) < 0.5 && Math.abs(b.height - next.height) < 0.5 ? b : next));
      } else setBox(null);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [frameRef, key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const d = e.shiftKey ? 20 : 4;
      const step = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
      if (step && movable) {
        e.preventDefault();
        onLook(patchPieces(lookRef.current, pieces, (p) => ({ x: (p.x || 0) + step[0], y: (p.y || 0) + step[1] })));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && movable) {
        e.preventDefault();
        onLook(deletePieces(lookRef.current, pieces));
        onClear();
      } else if (e.key === 'Escape') onClear();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [key, movable, onLook, onClear]); // eslint-disable-line react-hooks/exhaustive-deps

  const drag = (e, corner) => {
    if (!box || !movable) return;
    if (e.shiftKey && !corner) { onShiftPick?.(e.clientX, e.clientY); return; }
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const sx = e.clientX;
    const sy = e.clientY;
    const startLook = lookRef.current || {};
    const k = box.ratio || 1;
    const frame = frameRef.current;
    const f = frame.getBoundingClientRect();
    const C = { x: f.left + box.left + box.width / 2, y: f.top + box.top + box.height / 2 };
    const d0 = Math.max(8, Math.hypot(sx - C.x, sy - C.y));
    // where each piece sits at the start (screen centre), and its starting values
    const starts = Object.fromEntries(pieces.filter(editable).map((p) => {
      const r = union(elementsFor(frame, p).map(rectOf));
      const layer = (startLook.layers || []).find((l) => l.id === p.part);
      return [p.part, { c: r ? { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 } : C, v: layer || startLook.parts?.[p.part] || {} }];
    }));
    const single = pieces.length === 1 && isLayer(startLook, pieces[0].part);
    let pending = null;
    let raf = 0;
    const flush = () => { raf = 0; if (pending) { onLook(patchPieces(startLook, pieces, pending)); pending = null; } };
    const move = (ev) => {
      const dx = (ev.clientX - sx) / k;
      const dy = (ev.clientY - sy) / k;
      if (!corner) {
        pending = (_, p) => { const v = starts[p.part].v; return { x: (v.x || 0) + dx, y: (v.y || 0) + dy }; };
      } else if (single) {
        // one added piece stretches freely
        const v = starts[pieces[0].part].v;
        const left = corner.includes('w');
        const top = corner.includes('n');
        const w = Math.max(20, v.w + (left ? -dx : dx));
        const h = Math.max(20, v.h + (top ? -dy : dy));
        pending = () => ({ w, h, x: left ? v.x + (v.w - w) : v.x, y: top ? v.y + (v.h - h) : v.y });
      } else {
        // everything scales together around the selection's centre
        const s = Math.max(0.25, Math.min(4, Math.hypot(ev.clientX - C.x, ev.clientY - C.y) / d0));
        pending = (_, p, layer) => {
          const { c, v } = starts[p.part];
          const mx = ((c.x - C.x) * (s - 1)) / k;
          const my = ((c.y - C.y) * (s - 1)) / k;
          if (layer) {
            const w = v.w * s;
            const h = v.h * s;
            return { w, h, x: v.x + v.w / 2 + mx - w / 2, y: v.y + v.h / 2 + my - h / 2, ...(v.type === 'text' ? { size: Math.max(12, Math.min(240, v.size * s)) } : {}) };
          }
          return { s: Math.max(0.25, Math.min(4, (v.s || 1) * s)), x: (v.x || 0) + mx, y: (v.y || 0) + my };
        };
      }
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      if (raf) cancelAnimationFrame(raf);
      flush();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  if (!box) return null;
  const label = pieces.length > 1 ? `${pieces.length} selected` : pieces[0]?.label || 'Piece';
  return (
    <div className={`bd-sel ${movable ? '' : 'fixed'}`} style={{ left: box.left - 3, top: box.top - 3, width: box.width + 6, height: box.height + 6 }}
      onPointerDown={(e) => drag(e, null)} onDoubleClick={(e) => onDeep?.(e.clientX, e.clientY)} role="group"
      aria-label={`${label}. Drag to move, use the corners to resize, arrow keys to nudge, Shift-click to add.`}>
      <span>{label}</span>
      {movable && ['nw', 'ne', 'sw', 'se'].map((c) => <i key={c} className={c} onPointerDown={(e) => drag(e, c)} />)}
    </div>
  );
}
