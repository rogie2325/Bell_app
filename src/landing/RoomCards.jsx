// In the room: four stacked cards, each with a real UI piece. Cards are CSS
// sticky; as the next card covers one, its inner panel scales back and a solid
// paper shade dims it (never the sticky element itself).
import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, Heart, Laugh, MousePointer2, MousePointerClick, PartyPopper, Presentation, SendHorizontal, PhoneCall, ThumbsUp, UserCheck, Volume2 } from 'lucide-react';
import { useTheme } from '../demo/theme';
import { useInView } from './useInView';
import { gsap, Q, useGSAP, fadeFallback, reduced } from './anim';

const REACTIONS = [
  { Icon: ThumbsUp, label: 'Thumbs up', color: '#6366f1' },
  { Icon: Heart, label: 'Love it', color: '#ef4444' },
  { Icon: PartyPopper, label: 'Celebrate', color: '#f59e0b' },
  { Icon: Laugh, label: 'Ha', color: '#10b981' },
];

const BELLA = '/brand/bella-avatar-192.webp';
function BellaFace({ className = 'rc-ava', size = 28 }) {
  return <span className={className}><img src={BELLA} width={size} height={size} alt="" loading="lazy" decoding="async" /></span>;
}

// Bella has the whole left side of her card. When the card comes into view she
// plays her short scene once (a wave and hello, her mom calls mid-demo, an
// apology, then she introduces herself), with the lines captioned because it
// starts silent; then she rests on a seamless blinking loop. Hear Bella replays
// the scene with sound. Under reduced motion or Save-Data she is a still portrait.
const BELLA_CLIP = { story: '/brand/bella-story.mp4', idle: '/brand/bella-idle' }; // idle has .webm and .mp4
const BELLA_LINES = [
  { at: 0.9, to: 2.1, text: 'Hey! How\'s it going?' },
  { at: 2.2, to: 4.45, text: 'Phone ringing', ring: true },
  { at: 4.6, to: 7.2, text: 'Mom! I\'m in the middle of a demo.' },
  { at: 9.3, to: 10.55, text: 'Sorry about that.' },
  { at: 10.7, to: 13.35, text: 'I\'m Bella. I\'m always here when you need me.' },
  { at: 13.5, to: 15.4, text: 'Even when my mom is calling.' },
  { at: 15.5, to: 16.6, text: 'Sigh.' },
];
const BELLA_SAYS = 'Bella waves and says: Hey! How\'s it going? Her phone rings and she answers, annoyed: Mom! I\'m in the middle of a demo. Then, to you: Sorry about that. I\'m Bella. I\'m always here when you need me. Even when my mom is calling.';
function BellaStage() {
  const root = useRef(null);
  const story = useRef(null);
  const idle = useRef(null);
  const [phase, setPhaseState] = useState('still'); // still | story | idle
  const phaseRef = useRef('still');
  const setPhase = (p) => { phaseRef.current = p; setPhaseState(p); };
  const [line, setLine] = useState(-1);
  const still = reduced() || (typeof navigator !== 'undefined' && navigator.connection?.saveData);
  const play = (withSound) => {
    const v = story.current;
    if (!v || still) return;
    idle.current?.pause();
    v.muted = !withSound;
    try { v.currentTime = 0; } catch { /* not seekable yet */ }
    setPhase('story');
    v.play()?.catch(() => setPhase('still'));
  };
  const playRef = useRef(play);
  playRef.current = play;
  // she plays her scene once each time the card comes into view, and rests when it leaves
  useEffect(() => {
    if (still || !root.current) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.6 && phaseRef.current === 'still') playRef.current(false);
      if (e.intersectionRatio === 0 && phaseRef.current !== 'still') { story.current?.pause(); idle.current?.pause(); setPhase('still'); }
    }, { threshold: [0, 0.6] });
    io.observe(root.current);
    return () => io.disconnect();
  }, [still]);
  // captions follow the clip's clock
  useEffect(() => {
    if (phase !== 'story') { setLine(-1); return undefined; }
    let raf = 0;
    const tick = () => {
      const t = story.current?.currentTime ?? 0;
      const i = BELLA_LINES.findIndex((l) => t >= l.at && t < l.to);
      setLine((cur) => (cur === i ? cur : i));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);
  const toIdle = () => {
    const v = idle.current;
    if (!v) return;
    try { v.currentTime = 0; } catch { /* not seekable yet */ }
    v.play()?.catch(() => {});
    setPhase('idle');
  };
  const cap = line >= 0 ? BELLA_LINES[line] : null;
  return (
    <div ref={root} className={`rc-bella is-${phase}`}>
      <img className="rc-bella-still" src="/brand/bella-portrait-1024.webp" width="1024" height="1024" alt="Bella, the assistant in Bell Live" loading="lazy" decoding="async" />
      {!still && (
        <>
          <video ref={idle} className="rc-bella-v rc-bella-idle" muted loop playsInline preload="none" aria-hidden="true">
            <source src={`${BELLA_CLIP.idle}.webm`} type="video/webm" />
            <source src={`${BELLA_CLIP.idle}.mp4`} type="video/mp4" />
          </video>
          <video ref={story} className="rc-bella-v rc-bella-story" src={BELLA_CLIP.story} muted playsInline preload="none" aria-hidden="true" onEnded={toIdle} />
          <p className="lp-sr">{BELLA_SAYS}</p>
          {cap && (
            <p key={line} className={`rc-bella-cap glass glass--chip${cap.ring ? ' is-ring' : ''}`} aria-hidden="true">
              {cap.ring && <PhoneCall size={15} aria-hidden="true" />}{cap.text}
            </p>
          )}
          <button type="button" className="rc-bella-hear glass glass--chip" onClick={() => play(true)}>
            <Volume2 size={15} aria-hidden="true" /> Hear Bella
          </button>
        </>
      )}
    </div>
  );
}

function Assistant() {
  return (
    <div className="rc-snip rc-assist">
      <span className="ui-pill ui-pill--on"><AudioLines size={16} aria-hidden="true" /> Following the call</span>
      <p className="rc-bubble rc-bubble--me">They asked about onboarding. What do we offer?</p>
      <p className="rc-bubble rc-bubble--ai"><BellaFace /> Your onboarding PDF says setup takes two weeks with one named contact.</p>
      <span className="rc-input">Ask Bella <SendHorizontal size={16} aria-hidden="true" /></span>
    </div>
  );
}

// Laser and spotlight, live. The slide's dot follows the pointer, either on the
// slide itself or on the pad in the card's empty space (LaserPad), and a click
// spotlights the plan under it (click it again to clear), like L and S in a call.
const PLAN_LEFT = [5.7, 27.4, 49.8]; // the three plans on the still, % of its width
const planAt = (pct) => (pct < 27 ? 0 : pct < 49.5 ? 1 : pct < 71.6 ? 2 : -1);
const fire = (el, type, detail) => el?.closest('.rc-card')?.dispatchEvent(new CustomEvent(type, { detail }));

function Laser() {
  const root = useRef(null);
  const [spot, setSpot] = useState(1);
  const [pt, setPt] = useState(null); // { l, t } in % of the slide, or null when idle
  useEffect(() => {
    const card = root.current?.closest('.rc-card');
    if (!card) return undefined;
    const onLaser = (e) => setPt(e.detail.on ? { l: e.detail.l, t: e.detail.t } : null);
    const onSpot = (e) => setSpot((cur) => (e.detail.i === cur || e.detail.i < 0 ? -1 : e.detail.i));
    card.addEventListener('bell-laser', onLaser);
    card.addEventListener('bell-spot', onSpot);
    return () => { card.removeEventListener('bell-laser', onLaser); card.removeEventListener('bell-spot', onSpot); };
  }, []);
  const at = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { l: ((e.clientX - r.left) / r.width) * 100, t: ((e.clientY - r.top) / r.height) * 100 };
  };
  return (
    <div ref={root} className="rc-snip rc-laser">
      <div className="rc-keys">
        <kbd className="rc-key">L</kbd><kbd className="rc-key">S</kbd><kbd className="rc-key">Esc</kbd>
      </div>
      <div className={`rc-spot${pt ? ' is-live' : ''}`}
        onPointerMove={(e) => setPt(at(e))} onPointerLeave={() => setPt(null)}
        onClick={(e) => { const i = planAt(at(e).l); setSpot((cur) => (i === cur || i < 0 ? -1 : i)); }}>
        <img src="/landing/slide-pricing.webp" width="1280" height="800" alt="" loading="lazy" decoding="async" />
        <span className="rc-spot-dim" style={spot < 0 ? { opacity: 0 } : { left: `${PLAN_LEFT[spot]}%` }} />
        <span className="rc-dot" style={pt ? { left: `${pt.l}%`, top: `${pt.t}%` } : undefined} />
      </div>
    </div>
  );
}

// The pad in the Laser card's empty space: move over it and the laser follows
// (here, with its trail, and on the slide beside it); click to spotlight a plan.
function LaserPad() {
  const pad = useRef(null);
  const dot = useRef(null);
  const trail = useRef([]);
  const state = useRef({ x: 0, y: 0, on: false, raf: 0, pts: [] });
  const [live, setLive] = useState(false);
  const loop = () => {
    const st = state.current;
    const pts = st.pts;
    pts[0] = { x: st.x, y: st.y };
    for (let i = 1; i <= 4; i += 1) {
      const p = pts[i] || { x: st.x, y: st.y };
      const q = pts[i - 1];
      pts[i] = { x: p.x + (q.x - p.x) * 0.38, y: p.y + (q.y - p.y) * 0.38 };
    }
    if (dot.current) dot.current.style.transform = `translate(${st.x}px, ${st.y}px)`;
    trail.current.forEach((el, i) => { if (el) el.style.transform = `translate(${pts[i + 1].x}px, ${pts[i + 1].y}px) scale(${1 - (i + 1) * 0.16})`; });
    if (st.on) st.raf = requestAnimationFrame(loop);
  };
  useEffect(() => () => cancelAnimationFrame(state.current.raf), []);
  const where = (e) => {
    const r = pad.current.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, nx: (e.clientX - r.left) / r.width, ny: (e.clientY - r.top) / r.height };
  };
  const move = (e) => {
    const st = state.current;
    const w = where(e);
    st.x = w.x; st.y = w.y;
    if (!st.on) { st.on = true; st.pts = []; setLive(true); st.raf = requestAnimationFrame(loop); }
    // the pad maps onto the part of the slide that holds the plans
    fire(pad.current, 'bell-laser', { on: true, l: 3 + w.nx * 70, t: 14 + w.ny * 72 });
  };
  const leave = () => {
    state.current.on = false;
    cancelAnimationFrame(state.current.raf);
    setLive(false);
    fire(pad.current, 'bell-laser', { on: false });
  };
  return (
    <div ref={pad} className={`rc-stage rc-pad${live ? ' is-live' : ''}`} onPointerMove={move} onPointerLeave={leave} onPointerCancel={leave}
      onClick={(e) => fire(pad.current, 'bell-spot', { i: planAt(3 + where(e).nx * 70) })}>
      <span className="rc-pad-hint"><MousePointer2 size={15} aria-hidden="true" /> Move here to point the laser. Click to spotlight a plan.</span>
      {[0, 1, 2, 3].map((i) => <span key={i} className="rc-pad-trail" ref={(el) => { trail.current[i] = el; }} aria-hidden="true" />)}
      <span className="rc-pad-dot" ref={dot} aria-hidden="true" />
    </div>
  );
}

// Tap a reaction to see it the way the call shows it: a pill in the reaction's
// colour pops, floats up with a gentle sway and fades (same moves as the room's
// LiveLayer). The first one plays on its own when the card comes into view.
function Reactions() {
  const root = useRef(null);
  const layer = useRef(null);
  const [said, setSaid] = useState('');
  const { contextSafe } = useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const btns = root.current.querySelectorAll('.rc-reaction');
      const st = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 60%', once: true } });
      btns.forEach((b, i) => st.call(() => fly(b, i), null, 0.5 + i * 0.45));
    });
    return () => mm.revert();
  }, { scope: root });
  const fly = contextSafe((btn, i) => {
    const R = REACTIONS[i];
    const host = layer.current;
    if (!host || !btn) return;
    const hb = host.getBoundingClientRect();
    const bb = btn.querySelector('.rc-react-well').getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'rc-fly';
    el.style.setProperty('--c', R.color);
    el.innerHTML = btn.querySelector('.rc-react-well').innerHTML + '<em>Dana</em>';
    host.appendChild(el);
    const z = host.offsetWidth ? hb.width / host.offsetWidth : 1; // the snippet is CSS-zoomed on wide screens
    const x = (bb.left - hb.left) / z; const y = (bb.top - hb.top) / z;
    if (reduced()) {
      gsap.fromTo(el, { x, y: y - 40, autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, yoyo: true, repeat: 1, repeatDelay: 1.2, onComplete: () => el.remove() });
      return;
    }
    gsap.timeline({ onComplete: () => el.remove() })
      .fromTo(el, { x, y, autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1.15, duration: 0.35, ease: 'back.out(2.4)' })
      .to(el, { y: y - Math.max(170, (hb.height / z) * 0.9), duration: 2.4, ease: 'power1.out' }, 0)
      .to(el, { x: `+=${(Math.random() - 0.5) * 60}`, duration: 0.8, ease: 'sine.inOut', yoyo: true, repeat: 2 }, 0)
      .to(el, { scale: 0.9, autoAlpha: 0, duration: 0.6, ease: 'power1.in' }, 1.9);
    gsap.fromTo(btn.querySelector('.rc-react-well'), { scale: 0.8 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
  });
  return (
    <div ref={root} className="rc-snip rc-react">
      {REACTIONS.map(({ Icon, label, color }, i) => (
        <button key={label} type="button" className="rc-reaction" style={{ '--c': color }} aria-label={`Preview the ${label} reaction`}
          onClick={(e) => { fly(e.currentTarget, i); fire(e.currentTarget, 'bell-react', { i }); setSaid(`${label} sent`); }}>
          <span className="rc-react-well" style={{ color, background: `${color}1f` }}><Icon size={22} aria-hidden="true" /></span>
          {label}
        </button>
      ))}
      <span ref={layer} className="rc-fly-layer" aria-hidden="true" />
      <span className="lp-sr" aria-live="polite">{said}</span>
    </div>
  );
}

// A shower of reactions in the card's empty space. Each one falls, bounces off
// the top of the title and the body copy, then tumbles away. It runs only while
// the card is on screen, and tapping a reaction on the right adds a burst of it.
function ReactionShower() {
  const root = useRef(null);
  useEffect(() => {
    const host = root.current;
    if (!host || reduced() || !window.matchMedia('(min-width: 900px)').matches) return undefined;
    const copy = host.parentElement;
    const card = host.closest('.rc-card');
    const tpl = [...host.querySelectorAll('.rc-drop-tpl')].map((el) => el.innerHTML);
    let parts = []; let raf = 0; let last = 0; let nextSpawn = 0; let active = false; let lines = []; let W = 0; let H = 0; let n = 0;
    const measure = () => {
      const hb = host.getBoundingClientRect();
      W = hb.width; H = hb.height;
      lines = [];
      copy.querySelectorAll('.rc-title, .rc-body').forEach((el) => {
        const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
        const inset = el.matches('.rc-title') ? fs * 0.2 : fs * 0.3; // the glyph tops sit below the line box top
        const range = document.createRange();
        range.selectNodeContents(el);
        const byLine = new Map();
        [...range.getClientRects()].forEach((q) => {
          if (q.width < 3 || q.height < 6) return;
          const key = Math.round(q.top / 8);
          const cur = byLine.get(key);
          if (cur) { cur.l = Math.min(cur.l, q.left); cur.r = Math.max(cur.r, q.right); cur.t = Math.min(cur.t, q.top); }
          else byLine.set(key, { l: q.left, r: q.right, t: q.top });
        });
        byLine.forEach((q) => lines.push({ l: q.l - hb.left, r: q.r - hb.left, t: q.t - hb.top + inset }));
      });
    };
    const spawn = (i, x) => {
      if (parts.length >= 16) return;
      const R = REACTIONS[i];
      const el = document.createElement('span');
      el.className = 'rc-drop';
      el.style.setProperty('--c', R.color);
      el.innerHTML = tpl[i];
      host.appendChild(el);
      const r = 17;
      parts.push({ el, r, x: x ?? r + Math.random() * (W - r * 2), y: -r * 2, vx: (Math.random() - 0.5) * 90, vy: 40 + Math.random() * 80, rot: 0, vr: (Math.random() - 0.5) * 220, hits: 0, o: 1, dying: false });
    };
    const step = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000 || 0.016);
      last = now;
      if (active && now > nextSpawn) { spawn(n % REACTIONS.length); n += 1; nextSpawn = now + 380 + Math.random() * 260; }
      parts = parts.filter((p) => {
        const prevBottom = p.y + p.r;
        p.vy += 1500 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.x < p.r) { p.x = p.r; p.vx = Math.abs(p.vx) * 0.6; }
        if (p.x > W - p.r) { p.x = W - p.r; p.vx = -Math.abs(p.vx) * 0.6; }
        if (!p.dying && p.vy > 0) {
          const bottom = p.y + p.r;
          const hit = lines.find((ln) => p.x > ln.l - 6 && p.x < ln.r + 6 && prevBottom <= ln.t + 8 && bottom >= ln.t);
          if (hit) {
            p.y = hit.t - p.r;
            p.vy = -p.vy * (0.46 + Math.random() * 0.12);
            p.vx += (Math.random() - 0.5) * 220 + (p.x - (hit.l + hit.r) / 2) * 0.5;
            p.vr = p.vx * 2.4;
            p.hits += 1;
            if (p.hits >= 3 || Math.abs(p.vy) < 90) p.dying = true;
          } else if (bottom >= H - 4) { p.y = H - 4 - p.r; p.vy = -p.vy * 0.4; p.dying = true; }
        }
        if (p.dying) p.o -= dt * 2.6;
        if (p.o <= 0 || p.y > H + 60) { p.el.remove(); return false; }
        p.el.style.opacity = String(Math.max(0, p.o));
        p.el.style.transform = `translate(${p.x - p.r}px, ${p.y - p.r}px) rotate(${p.rot}deg)`;
        return true;
      });
      if (active || parts.length) raf = requestAnimationFrame(step); else raf = 0;
    };
    const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
    const io = new IntersectionObserver(([e]) => {
      active = e.intersectionRatio >= 0.5;
      if (active) { measure(); run(); }
    }, { threshold: [0, 0.5] });
    io.observe(host);
    const onReact = (e) => { measure(); for (let k = 0; k < 5; k += 1) spawn(e.detail.i); run(); };
    card?.addEventListener('bell-react', onReact);
    window.addEventListener('resize', measure);
    return () => { io.disconnect(); cancelAnimationFrame(raf); card?.removeEventListener('bell-react', onReact); window.removeEventListener('resize', measure); parts.forEach((p) => p.el.remove()); };
  }, []);
  return (
    <div ref={root} className="rc-shower" aria-hidden="true">
      {REACTIONS.map(({ Icon, label }) => <span key={label} className="rc-drop-tpl" hidden><Icon size={18} /></span>)}
    </div>
  );
}

// What the waiting room shows: your own deck on a loop.
const WAIT_DECK = ['/landing/slide-title.webp', '/landing/slide-flow.webp', '/landing/slide-pricing.webp', '/landing/slide-orbit.webp'];
function WaitLoop() {
  const root = useRef(null);
  const [i, setI] = useState(0);
  const inView = useInView(root, { threshold: 0.3 });
  useEffect(() => {
    if (!inView || reduced()) return undefined;
    const id = setInterval(() => setI((k) => (k + 1) % WAIT_DECK.length), 2400);
    return () => clearInterval(id);
  }, [inView]);
  return (
    <div ref={root} className="rc-stage rc-wloop" aria-hidden="true">
      <div className="rc-wloop-frame">
        {WAIT_DECK.map((src, k) => <img key={src} className={k === i ? 'is-on' : ''} src={src} width="1280" height="800" alt="" loading="lazy" decoding="async" />)}
        <span className="rc-wloop-pill glass glass--chip"><span className="rc-wloop-live" /> Playing while you wait</span>
        <span className="rc-wloop-bar">{WAIT_DECK.map((src, k) => <i key={src} className={k === i ? 'is-on' : k < i ? 'is-done' : ''} />)}</span>
      </div>
    </div>
  );
}

function Waiting() {
  const theme = useTheme();
  return (
    <div className="rc-snip rc-wait">
      <img src={`/landing/step-waiting-${theme}.webp`} width="1280" height="720" alt="The waiting room: the deck plays on a loop beside Copy guest link and Start presenting" loading="lazy" decoding="async" />
      <span className="ui-pill rc-joined glass glass--chip"><UserCheck size={16} aria-hidden="true" /> Dana joined</span>
    </div>
  );
}

const CARDS = [
  { bella: true, title: 'Bella, your private AI assistant', body: 'Ask her about the prospect, your material or a hard question while you talk. Only you see her answers. Turn on Let it follow the call and she listens along.', Snip: Assistant, label: 'Example' },
  { Icon: MousePointer2, title: 'Laser and spotlight', body: 'Press L for a laser pointer with a short trail. Press S and click any part of the slide to dim everything else. Escape clears both.', Snip: Laser, Stage: LaserPad, label: 'Try it', LabelIcon: MousePointerClick },
  { Icon: Heart, title: 'Reactions', body: 'Guests send a thumbs up, a heart, a celebration or a laugh, and everyone in the call sees it.', Snip: Reactions, Stage: ReactionShower, label: 'Tap one to try it', LabelIcon: MousePointerClick },
  { Icon: Presentation, title: 'A waiting room that\'s ready', body: 'Before anyone joins, your own deck plays on a loop, with the guest link and Start presenting one tap away. When a guest arrives, you see their name.', Snip: Waiting, Stage: WaitLoop },
];

export default function RoomCards() {
  const root = useRef(null);
  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const cards = q('.rc-card');
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        if (!next) return;
        const topOf = () => parseFloat(getComputedStyle(next).top) || 0;
        gsap.timeline({ scrollTrigger: { trigger: next, start: 'top bottom', end: () => `top ${topOf()}px`, scrub: true, invalidateOnRefresh: true } })
          .to(card.querySelector('.rc-inner'), { scale: 0.94, ease: 'none' }, 0)
          .to(card.querySelector('.rc-shade'), { opacity: 0.45, ease: 'none' }, 0);
      });
      q('.rc-copy').forEach((c) => gsap.from(c.children, { autoAlpha: 0, y: 12, duration: 0.4, stagger: 0.05, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 80%', once: true } }));
      gsap.from(q('.rc-head > *'), { autoAlpha: 0, y: 12, duration: 0.5, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: q('.rc-head')[0], start: 'top 85%', once: true } });
    });
    mm.add(Q.reduce, () => fadeFallback(root.current));
    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} className="lp-section rc" id="room" aria-labelledby="room-title">
      <div className="lp-container">
        <div className="rc-head">
          <h2 id="room-title" className="lp-h2" data-reveal>What you have in the room.</h2>
          <p className="lp-lead" data-reveal>Your notes and tools sit in a floating panel beside the slide, and the slide stays in front of everyone.</p>
        </div>
        <div className="rc-stack">
          {CARDS.map(({ Icon, bella, title, body, Snip, Stage, label, LabelIcon }, i) => (
            <div key={title} className="rc-card" style={{ '--i': i }} data-reveal>
              {bella ? (
                <div className="rc-inner rc-inner--bella">
                  <BellaStage />
                  <div className="rc-bella-side">
                    <div className="rc-copy rc-copy--bella">
                      <h3 className="rc-title">{title}</h3>
                      <p className="rc-body">{body}</p>
                    </div>
                    <div className="rc-snipwrap">
                      {label && <p className="lp-caption rc-label">{label}</p>}
                      <Snip />
                    </div>
                  </div>
                  <span className="rc-shade" aria-hidden="true" />
                </div>
              ) : (
                <div className="rc-inner">
                  <div className="rc-copy">
                    <span className="rc-icon"><Icon size={20} aria-hidden="true" /></span>
                    {Stage && <Stage />}
                    <h3 className="rc-title">{title}</h3>
                    <p className="rc-body">{body}</p>
                  </div>
                  <div className="rc-snipwrap">
                    {label && <p className="lp-caption rc-label rc-try">{LabelIcon && <LabelIcon size={14} aria-hidden="true" />}{label}</p>}
                    <Snip />
                  </div>
                  <span className="rc-shade" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
