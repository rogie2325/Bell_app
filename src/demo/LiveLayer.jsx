// Live interaction on top of the slide, for everyone in the call.
// Presenter: a laser pointer (L) with a short trail, and a spotlight (S) that
// dims everything but the piece you click. Guests: vote on a pricing plan,
// pick a booking time, and send reactions. Everything travels over the call's
// data channel on its own topic; the presenter's browser is the referee (it
// counts votes, confirms bookings and records both to the deck's results).
// Positions are shared in slide units (relative to the slide's canvas), so
// they land on the same spot on every screen whatever the layout.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDataChannel, useRoomContext } from '@livekit/components-react';
import { RoomEvent } from 'livekit-client';
import { Bell, CalendarCheck, Check, CircleHelp, Focus, Heart, Laugh, PartyPopper, ThumbsUp, Wand2 } from 'lucide-react';
import { isEmail } from './calendar';
import './schedule.css';
import { onRing, ringLocal, ringRemote } from '../slides/bell/ring';
import { EASE, gsap, reduced, useGSAP } from './motion';
import { recordResult } from './api';
import './live-layer.css';

const TOPIC = 'live';
const enc = (o) => new TextEncoder().encode(JSON.stringify(o));
const dec = (p) => { try { return JSON.parse(new TextDecoder().decode(p)); } catch { return null; } };
const isMember = (p) => p?.attributes?.role === 'member';
const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const firstName = (n = '') => n.trim().split(/\s+/)[0] || 'A guest';

const REACTIONS = [
  { id: 'up', Icon: ThumbsUp, label: 'Thumbs up', color: '#6366f1' },
  { id: 'love', Icon: Heart, label: 'Love it', color: '#ef4444' },
  { id: 'party', Icon: PartyPopper, label: 'Celebrate', color: '#f59e0b' },
  { id: 'laugh', Icon: Laugh, label: 'Ha', color: '#10b981' },
  { id: 'ask', Icon: CircleHelp, label: 'I have a question', color: '#0ea5e9' },
];
const REACTION = Object.fromEntries(REACTIONS.map((r) => [r.id, r]));

// What a spotlight can point at, kept to safe, known selectors.
const GROUPS = ['bar', 'step', 'chip', 'plan'];
function selectorFor(d) {
  if (!d) return null;
  if (d.a === 'vote' && Number.isInteger(d.v) && d.v >= 0 && d.v < 10) return `[data-vote="${d.v}"]`;
  if (d.a === 'slot' && Number.isInteger(d.v) && d.v >= 0 && d.v < 10) return `[data-slot="${d.v}"]`;
  if (d.a === 'group' && GROUPS.includes(d.v)) return `[data-part^="${d.v}-"]`;
  if (d.a === 'part' && /^[a-z0-9-]{1,24}$/.test(d.v)) return `[data-part="${d.v}"]`;
  return null;
}
const sameSpot = (a, b) => a && b && a.a === b.a && a.v === b.v;

const rootOf = (stage) => stage?.querySelector('[data-template], [data-variant]');
function unionRect(els, base) {
  if (!els.length) return null;
  const rs = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height);
  if (!rs.length) return null;
  const l = Math.min(...rs.map((r) => r.left)); const t = Math.min(...rs.map((r) => r.top));
  const r = Math.max(...rs.map((x) => x.right)); const b = Math.max(...rs.map((x) => x.bottom));
  return { x: l - base.left, y: t - base.top, w: r - l, h: b - t };
}

export default function LiveLayer({ isHost, cueIndex, cue, deckId, roomName, onSlot, hasBell = false, canInvite = false, onInvite }) {
  const layerRef = useRef(null);
  const [frame, setFrame] = useState(null);
  useEffect(() => { setFrame(layerRef.current?.closest('.dr-frame') || null); }, []);
  const room = useRoomContext();
  const cueRef = useRef({ cueIndex, cue });
  cueRef.current = { cueIndex, cue };

  const [mode, setMode] = useState('off'); // presenter: off | laser | spot
  const [spot, setSpot] = useState(null);
  const [pointerOn, setPointerOn] = useState(false);
  const [counts, setCounts] = useState({}); // cue -> [votes per plan]
  const [mine, setMine] = useState({}); // guest: cue -> plan they voted for
  const [pending, setPending] = useState({}); // guest: cue -> slot asked for
  const [targets, setTargets] = useState([]); // vote and slot boxes on screen
  const [floats, setFloats] = useState([]);
  const [toast, setToast] = useState(null);
  const [mail, setMail] = useState(null); // guest: where the invitation for a picked time goes
  const asked = useRef(new Set()); // presenter: one invitation per person and slide
  const votesRef = useRef({}); // presenter: cue -> { voterId: { choice, name } }
  const slotsRef = useRef({}); // presenter: cue -> slot
  const lastReact = useRef(new Map());
  const lastRing = useRef(new Map());
  const pointerRef = useRef({ x: 0.5, y: 0.5 });

  const { send } = useDataChannel(TOPIC, (msg) => onMessage(msg));
  const publish = useCallback((obj, reliable = true) => {
    send(enc(obj), { reliable, topic: TOPIC }).catch(() => {});
  }, [send]);

  // ----- presenter as referee -----
  const tally = (cue) => {
    const n = stageEl()?.querySelectorAll('[data-vote]').length || 0;
    const arr = Array.from({ length: Math.max(n, 1) }, () => 0);
    Object.values(votesRef.current[cue] || {}).forEach(({ choice }) => { if (choice < arr.length) arr[choice] += 1; });
    return arr;
  };
  const stageEl = () => layerRef.current?.parentElement;
  const labelOf = (attr, i) => stageEl()?.querySelector(`[data-${attr}="${i}"]`)?.getAttribute(`data-${attr}-label`) || '';

  const say = useCallback((text, Icon) => setToast({ text, Icon, key: Date.now() }), []);

  function onMessage(msg) {
    const d = dec(msg.payload);
    const from = msg.from;
    if (!d || !from) return;
    const host = isMember(from);
    const now = cueRef.current.cueIndex;
    if (d.t === 'P' && !isHost && host) {
      pointerRef.current = { x: clamp01(d.x), y: clamp01(d.y) };
      setPointerOn(Boolean(d.on));
    } else if (d.t === 'S' && !isHost && host) {
      setSpot(selectorFor(d.d) ? d.d : null);
    } else if (d.t === 'T' && !isHost && host && Number.isInteger(d.cue) && Array.isArray(d.c)) {
      setCounts((c) => ({ ...c, [d.cue]: d.c.slice(0, 10).map((v) => Math.max(0, Math.floor(Number(v) || 0))) }));
    } else if (d.t === 'B' && !isHost && host && Number.isInteger(d.cue) && Number.isInteger(d.slot)) {
      onSlot?.(d.cue, d.slot);
      setPending((p) => ({ ...p, [d.cue]: undefined }));
    } else if (d.t === 'R' && REACTION[d.i]) {
      // at most one reaction every 400ms from each person
      const last = lastReact.current.get(from.identity) || 0;
      if (Date.now() - last < 400) return;
      lastReact.current.set(from.identity, Date.now());
      addFloat(d.i, isHost ? firstName(from.name) : '');
    } else if (d.t === 'M' && isHost && !host && onInvite && Number.isInteger(d.cue) && d.cue === now && Number.isInteger(d.slot)) {
      // a guest picked a time and says where to send the invitation
      const key = `${from.identity}:${d.cue}`;
      const email = typeof d.email === 'string' ? d.email.trim().slice(0, 200) : '';
      const back = (ok, error = '') => send(enc({ t: 'C', ok, error }), { reliable: true, topic: TOPIC, destinationIdentities: [from.identity] }).catch(() => {});
      if (asked.current.has(key) || asked.current.size >= 20) { back(false, 'An invitation was already sent for this call.'); return; }
      asked.current.add(key);
      onInvite({ cue: cueRef.current.cue, slot: d.slot, email })
        .then(() => { back(true); say(`Invitation sent to ${email}`, CalendarCheck); })
        .catch((e) => { asked.current.delete(key); back(false, e.message); say(`Invitation not sent: ${e.message}`); });
    } else if (d.t === 'C' && !isHost && host) {
      setMail((m) => (m ? { ...m, status: d.ok ? 'sent' : 'typing', error: d.ok ? '' : String(d.error || 'That did not go through. Try again.').slice(0, 160) } : m));
    } else if (d.t === 'G') {
      // someone rang the bell: up to four rings a second from each person
      const last = lastRing.current.get(from.identity) || 0;
      if (Date.now() - last < 230) return;
      lastRing.current.set(from.identity, Date.now());
      ringRemote();
      if (Date.now() - last > 3000) say(`${firstName(from.name)} rang the bell`, Bell);
    } else if (d.t === 'V' && isHost && !host && d.cue === now && Number.isInteger(d.choice)) {
      const n = stageEl()?.querySelectorAll('[data-vote]').length || 0;
      if (d.choice < 0 || d.choice >= n) return;
      votesRef.current[now] = { ...(votesRef.current[now] || {}), [from.identity]: { choice: d.choice, name: from.name || '' } };
      const c = tally(now);
      setCounts((x) => ({ ...x, [now]: c }));
      publish({ t: 'T', cue: now, c });
      const label = labelOf('vote', d.choice);
      say(`${firstName(from.name)} voted for ${label || 'a plan'}`, Check);
      recordResult({ deckId, room: roomName, cueIndex: now, cueTitle: cueRef.current.cue?.title, kind: 'vote', choice: d.choice, label, voterId: from.identity, voterName: from.name })
        .catch(() => say('Vote shown but not saved. Check your connection.'));
    } else if (d.t === 'K' && isHost && !host && d.cue === now && Number.isInteger(d.slot)) {
      const n = stageEl()?.querySelectorAll('[data-slot]').length || 0;
      if (d.slot < 0 || d.slot >= n) return;
      slotsRef.current[now] = d.slot;
      onSlot?.(now, d.slot);
      publish({ t: 'B', cue: now, slot: d.slot });
      const label = labelOf('slot', d.slot);
      say(`${firstName(from.name)} picked ${label || 'a time'}`, CalendarCheck);
      recordResult({ deckId, room: roomName, cueIndex: now, cueTitle: cueRef.current.cue?.title, kind: 'booking', choice: d.slot, label, voterId: from.identity, voterName: from.name })
        .catch(() => say('Booking shown but not saved. Check your connection.'));
    }
  }

  // the 3D bell: a click here rings it for everyone else in the call too
  useEffect(() => onRing(({ local }) => { if (local) publish({ t: 'G' }); }), [publish]);

  // new cue: the spotlight resets and guests get this cue's results
  useEffect(() => {
    setSpot(null);
    if (!isHost) return;
    publish({ t: 'S', d: null });
    if (votesRef.current[cueIndex]) publish({ t: 'T', cue: cueIndex, c: tally(cueIndex) });
    if (Number.isInteger(slotsRef.current[cueIndex])) publish({ t: 'B', cue: cueIndex, slot: slotsRef.current[cueIndex] });
  }, [cueIndex, isHost]); // eslint-disable-line react-hooks/exhaustive-deps
  // someone joins late: catch them up
  useEffect(() => {
    if (!isHost) return undefined;
    const onJoin = () => setTimeout(() => {
      const now = cueRef.current.cueIndex;
      if (votesRef.current[now]) publish({ t: 'T', cue: now, c: tally(now) });
      if (Number.isInteger(slotsRef.current[now])) publish({ t: 'B', cue: now, slot: slotsRef.current[now] });
    }, 1200);
    room.on(RoomEvent.ParticipantConnected, onJoin);
    return () => { room.off(RoomEvent.ParticipantConnected, onJoin); };
  }, [room, isHost, publish]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- presenter tools: L laser, S spotlight, Escape clears -----
  useEffect(() => {
    if (!isHost) return undefined;
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const k = e.key.toLowerCase();
      if (k === 'l') setMode((m) => (m === 'laser' ? 'off' : 'laser'));
      else if (k === 'b' && hasBell) ringLocal();
      else if (k === 's') setMode((m) => (m === 'spot' ? 'off' : 'spot'));
      else if (e.key === 'Escape') { setMode('off'); setSpot(null); publish({ t: 'S', d: null }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHost, publish, hasBell]);

  // laser: share the pointer about 20 times a second while it is over the slide
  useEffect(() => {
    if (!isHost || mode !== 'laser') { if (isHost) { setPointerOn(false); publish({ t: 'P', on: false, x: 0, y: 0 }, false); } return undefined; }
    let last = 0;
    const move = (e) => {
      const root = rootOf(stageEl());
      if (!root) return;
      const r = root.getBoundingClientRect();
      const s = stageEl().getBoundingClientRect();
      const inside = e.clientX >= s.left && e.clientX <= s.right && e.clientY >= s.top && e.clientY <= s.bottom;
      const p = { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) };
      pointerRef.current = p;
      setPointerOn(inside);
      const now = performance.now();
      if (now - last > 50) { last = now; publish({ t: 'P', on: inside, ...p }, false); }
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [isHost, mode, publish]);  

  // spotlight: click a piece on the slide
  const pickSpot = (e) => {
    const hit = document.elementsFromPoint(e.clientX, e.clientY).find((el) => stageEl()?.contains(el) && el.closest('[data-vote], [data-slot], [data-part]') && !el.closest('.lv-layer'));
    const el = hit?.closest('[data-vote], [data-slot], [data-part]');
    let d = null;
    if (el?.dataset.vote !== undefined) d = { a: 'vote', v: Number(el.dataset.vote) };
    else if (el?.dataset.slot !== undefined) d = { a: 'slot', v: Number(el.dataset.slot) };
    else if (el?.dataset.part) {
      const g = el.dataset.part.match(/^([a-z]+)-\d+$/);
      d = g && GROUPS.includes(g[1]) ? { a: 'group', v: g[1] } : { a: 'part', v: el.dataset.part };
    }
    const next = sameSpot(d, spot) ? null : d;
    setSpot(next);
    publish({ t: 'S', d: next });
  };

  // ----- where things are on screen (the slide animates, so follow every frame) -----
  const spotBox = useRef(null);
  const dotRef = useRef(null);
  const trailRef = useRef([]);
  useLayoutEffect(() => {
    let raf = 0;
    let prev = '';
    const tick = () => {
      const stage = stageEl();
      if (stage) {
        const base = stage.getBoundingClientRect();
        // vote and slot targets
        const found = [...stage.querySelectorAll('[data-vote], [data-slot]')].filter((el) => !el.closest('.lv-layer')).map((el) => {
          const kind = el.dataset.vote !== undefined ? 'vote' : 'slot';
          const i = Number(kind === 'vote' ? el.dataset.vote : el.dataset.slot);
          const r = unionRect([el], base);
          return r && { kind, i, label: el.getAttribute(`data-${kind}-label`) || '', ...r };
        }).filter(Boolean);
        const sig = found.map((t) => `${t.kind}${t.i}:${Math.round(t.x)},${Math.round(t.y)},${Math.round(t.w)},${Math.round(t.h)}`).join('|');
        if (sig !== prev) { prev = sig; setTargets(found); }
        // spotlight hole
        const sel = selectorFor(spot);
        const box = spotBox.current;
        if (box && sel) {
          const r = unionRect([...stage.querySelectorAll(sel)].filter((el) => !el.closest('.lv-layer')), base);
          if (r) gsap.set(box, { x: r.x - 14, y: r.y - 14, width: r.w + 28, height: r.h + 28 });
        }
        // laser dot follows the shared pointer
        const root = rootOf(stage);
        if (root && dotRef.current) {
          const rr = root.getBoundingClientRect();
          const px = rr.left - base.left + pointerRef.current.x * rr.width;
          const py = rr.top - base.top + pointerRef.current.y * rr.height;
          dotRef.current.__to?.(px, py);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [spot]);  

  // ----- motion -----
  const { contextSafe } = useGSAP(() => {
    // laser: the dot glides to each update, the trail lags a little more each step
    const parts = [dotRef.current, ...trailRef.current].filter(Boolean);
    const movers = parts.map((el, i) => ({
      x: gsap.quickTo(el, 'x', { duration: 0.1 + i * 0.05, ease: 'power3.out' }),
      y: gsap.quickTo(el, 'y', { duration: 0.1 + i * 0.05, ease: 'power3.out' }),
    }));
    if (dotRef.current) dotRef.current.__to = (x, y) => movers.forEach((m) => { m.x(x); m.y(y); });
    if (!reduced()) gsap.from('.lv-tools, .lv-react', { autoAlpha: 0, x: (i, el) => (el.classList.contains('lv-tools') ? -16 : 16), duration: 0.6, ease: EASE.out, delay: 0.2 });
  }, { scope: layerRef });

  useGSAP(() => {
    if (!spotBox.current) return;
    if (spot) gsap.to(spotBox.current, { autoAlpha: 1, duration: reduced() ? 0 : 0.45, ease: EASE.soft });
    else gsap.to(spotBox.current, { autoAlpha: 0, duration: reduced() ? 0 : 0.3, ease: EASE.soft });
  }, { scope: layerRef, dependencies: [spot ? `${spot.a}${spot.v}` : ''] });

  useGSAP(() => {
    const els = [dotRef.current, ...trailRef.current].filter(Boolean);
    gsap.to(els, { autoAlpha: pointerOn ? 1 : 0, scale: pointerOn ? 1 : 0.4, duration: 0.2, ease: EASE.soft, stagger: 0.02 });
  }, { scope: layerRef, dependencies: [pointerOn] });

  // vote counts pop when they change
  const countKey = JSON.stringify(counts[cueIndex] || []);
  useGSAP(() => {
    if (reduced() || !layerRef.current?.querySelector('.lv-count')) return;
    gsap.fromTo('.lv-count', { scale: 0.7 }, { scale: 1, duration: 0.45, ease: EASE.spring });
  }, { scope: layerRef, dependencies: [countKey] });

  // presenter notices slide down, then leave
  useGSAP(() => {
    if (!toast) return undefined;
    const tl = gsap.timeline({ onComplete: contextSafe(() => setToast(null)) });
    tl.fromTo('.lv-toast', { autoAlpha: 0, y: -14, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: reduced() ? 0 : 0.45, ease: EASE.spring })
      .to('.lv-toast', { autoAlpha: 0, y: -10, duration: reduced() ? 0 : 0.35, ease: EASE.soft }, '+=3.2');
    return () => tl.kill();
  }, { scope: layerRef, dependencies: [toast?.key] });

  // reactions float up the right side with a gentle sway
  const addFloat = contextSafe((id, name) => {
    const key = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setFloats((f) => [...f.slice(-14), { id, name, key, x: 0.68 + Math.random() * 0.24 }]);
  });
  const floatsKey = floats.map((f) => f.key).join(',');
  useGSAP(() => {
    const el = layerRef.current?.querySelector('.lv-float:not([data-flying])');
    if (!el) return;
    el.setAttribute('data-flying', '1');
    const key = el.dataset.key;
    const done = contextSafe(() => setFloats((f) => f.filter((x) => x.key !== key)));
    if (reduced()) { gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, yoyo: true, repeat: 1, repeatDelay: 1.2, onComplete: done }); return; }
    const h = layerRef.current.clientHeight;
    gsap.timeline({ onComplete: done })
      .fromTo(el, { autoAlpha: 0, scale: 0.4, y: 0 }, { autoAlpha: 1, scale: 1.15, duration: 0.35, ease: EASE.spring })
      .to(el, { y: -h * 0.55, duration: 2.4, ease: 'power1.out' }, 0)
      .to(el, { x: `+=${(Math.random() - 0.5) * 60}`, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: 2 }, 0)
      .to(el, { scale: 0.9, autoAlpha: 0, duration: 0.6, ease: 'power1.in' }, 1.9);
  }, { scope: layerRef, dependencies: [floatsKey] });

  // ----- guest actions -----
  const vote = (i) => {
    setMine((m) => ({ ...m, [cueIndex]: i }));
    publish({ t: 'V', cue: cueIndex, choice: i });
  };
  const book = (i) => {
    setPending((p) => ({ ...p, [cueIndex]: i }));
    publish({ t: 'K', cue: cueIndex, slot: i });
    if (canInvite) setMail((m) => ({ cue: cueIndex, slot: i, label: labelOf('slot', i), email: m?.email || '', status: 'typing', error: '' }));
  };
  const react = (id) => {
    const last = lastReact.current.get('me') || 0;
    if (Date.now() - last < 400) return;
    lastReact.current.set('me', Date.now());
    publish({ t: 'R', i: id });
    addFloat(id, '');
  };

  const cueCounts = counts[cueIndex] || [];
  const myVote = mine[cueIndex];
  const total = cueCounts.reduce((a, b) => a + b, 0);

  return (
    <div className={`lv-layer ${mode === 'laser' ? 'laser' : ''}`} ref={layerRef}>
      <div className="lv-spot" ref={spotBox} aria-hidden="true" />

      {/* votes and bookings sit over the plan cards and time slots */}
      {targets.map((t) => {
        const count = t.kind === 'vote' ? cueCounts[t.i] || 0 : 0;
        const picked = t.kind === 'slot' && pending[cueIndex] === t.i;
        const style = { left: t.x, top: t.y, width: t.w, height: t.h };
        if (isHost) {
          return t.kind === 'vote' && total > 0 ? (
            <span key={`${t.kind}${t.i}`} className="lv-target host" style={style}>
              <span className="lv-count">{count} {count === 1 ? 'vote' : 'votes'}</span>
            </span>
          ) : null;
        }
        return (
          <button type="button" key={`${t.kind}${t.i}`} className={`lv-target ${t.kind} ${myVote === t.i && t.kind === 'vote' ? 'mine' : ''} ${picked ? 'mine' : ''}`} style={style}
            onClick={() => (t.kind === 'vote' ? vote(t.i) : book(t.i))}
            aria-label={t.kind === 'vote' ? `Vote for ${t.label || `plan ${t.i + 1}`}` : `Pick ${t.label || `time ${t.i + 1}`}`}>
            {t.kind === 'vote' && (myVote === t.i || total > 0) && (
              <span className="lv-count">{myVote === t.i ? <><Check size={13} /> Your pick</> : null}{total > 0 ? `${myVote === t.i ? ' · ' : ''}${count} ${count === 1 ? 'vote' : 'votes'}` : ''}</span>
            )}
            {t.kind === 'vote' && myVote === undefined && <span className="lv-hint">Tap to vote</span>}
            {picked && <span className="lv-count"><CalendarCheck size={13} /> Sent</span>}
          </button>
        );
      })}

      {/* laser pointer with a short trail */}
      {[4, 3, 2, 1].map((n, i) => <span key={n} className="lv-trail" ref={(el) => { trailRef.current[i] = el; }} style={{ '--s': 1 - n * 0.14 }} aria-hidden="true" />)}
      <span className="lv-dot" ref={dotRef} aria-hidden="true" />

      {isHost && mode === 'spot' && <div className="lv-catch" onClick={pickSpot} title="Click a piece to spotlight it, click it again to clear" />}

      {floats.map((f) => {
        const R = REACTION[f.id];
        return (
          <span key={f.key} data-key={f.key} className="lv-float" style={{ left: `${f.x * 100}%`, '--c': R.color }}>
            <R.Icon size={22} />
            {f.name && <em>{f.name}</em>}
          </span>
        );
      })}

      {/* on the frame, not the slide: a recording captures the slide's layer (recorder.js) */}
      {isHost ? frame && createPortal(
        <div className="lv-tools" role="toolbar" aria-label="Presenter tools">
          <button type="button" className={mode === 'laser' ? 'on' : ''} onClick={() => setMode((m) => (m === 'laser' ? 'off' : 'laser'))} title="Laser pointer (L)" aria-pressed={mode === 'laser'}><Wand2 size={17} /></button>
          <button type="button" className={mode === 'spot' || spot ? 'on' : ''} onClick={() => { if (spot) { setSpot(null); publish({ t: 'S', d: null }); setMode('off'); } else setMode((m) => (m === 'spot' ? 'off' : 'spot')); }}
            title={spot ? 'Clear the spotlight (Esc)' : 'Spotlight: click a piece (S)'} aria-pressed={mode === 'spot' || Boolean(spot)}><Focus size={17} /></button>
          {/* the cue panel can sit over the bell, so the presenter can always ring it from here */}
          {hasBell && <button type="button" onClick={ringLocal} title="Ring the bell (B)" aria-label="Ring the bell for everyone"><Bell size={17} /></button>}
        </div>,
        frame,
      ) : (
        <div className="lv-react" role="toolbar" aria-label="Send a reaction">
          {REACTIONS.map((r) => <button type="button" key={r.id} onClick={() => react(r.id)} title={r.label} aria-label={r.label} style={{ '--c': r.color }}><r.Icon size={17} /></button>)}
        </div>
      )}

      {!isHost && mail && mail.cue === cueIndex && (
        <form className="lv-mail" aria-label="Calendar invitation" onSubmit={(e) => {
          e.preventDefault();
          if (!isEmail(mail.email.trim())) { setMail({ ...mail, error: "That doesn't look like an email address." }); return; }
          const hosts = [...room.remoteParticipants.values()].filter(isMember).map((p) => p.identity);
          // only the presenter gets the address, never the other guests
          if (!hosts.length) { setMail({ ...mail, error: 'The presenter is not connected right now.' }); return; }
          setMail({ ...mail, status: 'sending', error: '' });
          send(enc({ t: 'M', cue: mail.cue, slot: mail.slot, email: mail.email.trim() }), { reliable: true, topic: TOPIC, destinationIdentities: hosts })
            .catch(() => setMail((m) => ({ ...m, status: 'typing', error: 'That did not go through. Try again.' })));
        }}>
          {mail.status === 'sent' ? (
            <><strong>Invitation on its way</strong><span>Check {mail.email} for {mail.label}.</span><button type="button" onClick={() => setMail(null)}>Done</button></>
          ) : (
            <>
              <strong>{mail.label ? `${mail.label} it is. ` : ''}Where should the invite go?</strong>
              <span>
                <input type="email" value={mail.email} onChange={(e) => setMail({ ...mail, email: e.target.value, error: '' })} placeholder="you@company.com" aria-label="Your email" autoComplete="email" maxLength={200} autoFocus />
                <button type="submit" disabled={mail.status === 'sending'}>{mail.status === 'sending' ? 'Sending' : 'Send invite'}</button>
              </span>
              {mail.error && <span className="no" role="alert">{mail.error}</span>}
              <button type="button" className="quiet" onClick={() => setMail(null)}>No thanks</button>
            </>
          )}
        </form>
      )}

      {toast && <div className="lv-toast" key={toast.key}>{toast.Icon && <toast.Icon size={15} />}{toast.text}</div>}
    </div>
  );
}
