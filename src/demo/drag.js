// Drag helpers for the call room on phones: the floating camera tiles and the
// panels (host sheet, waiting room, next-cue card) move by touch or mouse.
// Positions are remembered per device. Every storage call is guarded, because
// private windows and blocked site data make localStorage throw or come back empty.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { EASE, gsap, reduced } from './motion';

export function loadPos(key) {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) || 'null');
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
}

export function savePos(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch { /* storage blocked: the position just lasts for this visit */ }
}

const clamp = (min, max, v) => (max < min ? (min + max) / 2 : Math.min(max, Math.max(min, v)));

// A tap shorter than this, twice within DOUBLE_MS, is a double tap.
const MOVE_PX = 6;
const DOUBLE_MS = 320;
// buttons, links and fields inside a handle area keep working as themselves
const INTERACTIVE = 'button, a, input, textarea, select, [role="button"], [contenteditable="true"]';

// Keeps an offset inside the frame with an even margin. The element's own box
// (offsetLeft/Top/Width/Height) ignores transforms, so entrance tweens do not skew it.
function clampOffset(el, frame, x, y, m = 12) {
  const W = frame.clientWidth;
  const H = frame.clientHeight;
  const l = el.offsetLeft;
  const t = el.offsetTop;
  return {
    x: Math.round(clamp(m - l, W - m - (l + el.offsetWidth), x)),
    y: Math.round(clamp(m - t, H - m - (t + el.offsetHeight), y)),
  };
}

// The offset lives in two custom properties that demo.css turns into `translate`.
// GSAP entrance tweens clear inline transforms (translate included) when they
// finish, so a variable survives where an inline translate would not.
const setOffset = (el, x, y) => {
  if (x || y) { el.style.setProperty('--drag-x', `${x}px`); el.style.setProperty('--drag-y', `${y}px`); }
  else { el.style.removeProperty('--drag-x'); el.style.removeProperty('--drag-y'); }
};
const getOffset = (el) => ({ x: parseFloat(el.style.getPropertyValue('--drag-x')) || 0, y: parseFloat(el.style.getPropertyValue('--drag-y')) || 0 });

// Floating panels: each spec names the panel (sel), the parts that grab it
// (handle) and its storage key. Dragging starts only on a handle area that is
// not a button, so a drag never presses anything. A double tap on the handle
// glides the panel home and forgets the saved spot. Moves by the CSS `translate`
// property (through variables), so it never fights the GSAP tweens on `transform`.
export function usePanelDrag(frameRef, specs, enabled) {
  const specsRef = useRef(specs);
  specsRef.current = specs;
  const on = useRef(enabled);
  on.current = enabled;

  // apply the saved spot to a panel the first time it shows (and after a resize)
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    specsRef.current.forEach((s) => {
      const el = frame.querySelector(s.sel);
      if (!el) return;
      if (!enabled) {
        if (el.dataset.dragged) { setOffset(el, 0, 0); delete el.dataset.dragged; }
        return;
      }
      if (el.dataset.dragged) return;
      el.dataset.dragged = '1';
      const pos = loadPos(s.key);
      if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
        const c = clampOffset(el, frame, pos.x, pos.y);
        setOffset(el, c.x, c.y);
      }
    });
  });

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const reclamp = () => {
      if (!on.current) return;
      specsRef.current.forEach((s) => {
        const el = frame.querySelector(s.sel);
        const pos = loadPos(s.key);
        if (!el || !pos) return;
        const c = clampOffset(el, frame, pos.x, pos.y);
        setOffset(el, c.x, c.y);
      });
    };
    const lastTap = {};
    const homing = new WeakMap();
    const onDown = (e) => {
      if (!on.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const spec = specsRef.current.find((s) => e.target.closest?.(`${s.sel} :is(${s.handle})`));
      if (!spec) return;
      const el = e.target.closest(spec.sel);
      const hit = e.target.closest(INTERACTIVE);
      if (!el || (hit && el.contains(hit))) return;
      e.preventDefault();
      const handle = e.target;
      try { handle.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
      homing.get(el)?.kill();
      const now0 = getOffset(el);
      const from = clampOffset(el, frame, now0.x, now0.y);
      const sx = e.clientX;
      const sy = e.clientY;
      let moved = false;
      let cur = from;
      const move = (ev) => {
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (!moved && Math.hypot(dx, dy) < MOVE_PX) return;
        if (!moved) { moved = true; el.classList.add('is-dragging'); }
        cur = clampOffset(el, frame, from.x + dx, from.y + dy);
        setOffset(el, cur.x, cur.y);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        el.classList.remove('is-dragging');
        if (moved) {
          savePos(spec.key, cur);
          lastTap[spec.key] = 0;
          return;
        }
        const now = Date.now();
        if (now - (lastTap[spec.key] || 0) < DOUBLE_MS) {
          // double tap: glide back to where the panel normally sits
          lastTap[spec.key] = 0;
          savePos(spec.key, null);
          const p = { ...from };
          homing.set(el, gsap.to(p, {
            x: 0, y: 0, duration: reduced() ? 0 : 0.4, ease: EASE.soft,
            onUpdate: () => setOffset(el, Math.round(p.x), Math.round(p.y)),
          }));
        } else {
          lastTap[spec.key] = now;
        }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', reclamp);
    return () => {
      frame.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', reclamp);
    };
  }, [frameRef]);
}

// The floating camera tiles move as one group. `groupRef` holds the group's
// laid-out box and the safe area it may travel in; on release the group snaps
// to the nearer side with a short ease and `onDrop` gets the new spot as
// { side, f } (f is how far down the free height, 0 to 1).
export function usePipDrag(frameRef, groupRef, onDrop) {
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return undefined;
    const onDown = (e) => {
      const tile = e.target.closest?.('.dr-tile.pip');
      const g = groupRef.current;
      if (!tile || !g || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const els = [...frame.querySelectorAll('.dr-tile.pip')];
      const sx = e.clientX;
      const sy = e.clientY;
      let moved = false;
      let dx = 0;
      let dy = 0;
      const place = (x, y) => els.forEach((el) => { el.style.translate = `${x}px ${y}px`; });
      const move = (ev) => {
        const rx = ev.clientX - sx;
        const ry = ev.clientY - sy;
        if (!moved) {
          if (Math.hypot(rx, ry) < MOVE_PX) return;
          moved = true;
          try { tile.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
          frame.classList.add('pip-held');
        }
        dx = clamp(g.safe.left, g.safe.right - g.w, g.x + rx) - g.x;
        dy = clamp(g.safe.top, g.safe.bottom - g.h, g.y + ry) - g.y;
        place(dx, dy);
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        if (!moved) return; // a tap stays a tap
        const mid = (g.safe.left + g.safe.right) / 2;
        const side = g.x + dx + g.w / 2 < mid ? 'left' : 'right';
        const tx = (side === 'left' ? g.safe.left : g.safe.right - g.w) - g.x;
        const span = g.safe.bottom - g.h - g.safe.top;
        const spot = { side, f: span > 0 ? clamp(0, 1, (g.y + dy - g.safe.top) / span) : 0 };
        const p = { x: dx, y: dy };
        gsap.to(p, {
          x: tx, duration: reduced() ? 0 : 0.32, ease: EASE.soft,
          onUpdate: () => place(p.x, p.y),
          onComplete: () => dropRef.current(spot, g),
        });
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    };
    frame.addEventListener('pointerdown', onDown);
    return () => frame.removeEventListener('pointerdown', onDown);
  }, [frameRef, groupRef]);
}

// After the dropped spot reaches the layout, the tiles' own transform already
// holds it: clear the drag offset in the same frame, with transitions held, so nothing jumps.
export function settlePip(frame) {
  if (!frame) return;
  frame.querySelectorAll('.dr-tile').forEach((el) => { el.style.translate = ''; });
  void frame.offsetWidth; // commit the new transform before transitions come back
  frame.classList.remove('pip-held');
}
