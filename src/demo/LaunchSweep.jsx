// The hand-off from the lobby to the call. After the button's rocket clears
// the button, a bigger rocket streaks across the screen (with a whoosh) and
// leaves a thick trail of billowing smoke that swells until it fills the
// screen behind it. The "You are now live" card is dragged in by that trail:
// it is revealed through a soft, lobed smoke edge that follows the rocket, so
// the smoke itself pulls the next screen through. Once the screen is covered
// the room mounts underneath (onCover); the smoke thins and drifts away while
// an announcer says "You are now live" and each word lands on its beat, "live"
// in the brand gradient with the ringing bell and a chime. Then the card is
// pulled off to the right through a last wisp of smoke and the room shows
// (onDone).
//
// Performance: the smoke is a small 2D canvas (half resolution, soft sprites
// pre-drawn once, at most MAX_PUFFS puffs) drawn from the GSAP ticker; the
// reveal is two counter-moving transforms under a static mask image, so the
// card never re-lays out or repaints while it moves.
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { SplitText } from 'gsap/SplitText';
import { Presentation, Rocket } from 'lucide-react';
import { EASE, gsap, reduced, useGSAP } from './motion';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { BELL_LOTTIE } from './bellLottie';
import { chime, playVoice, preloadVoice, whoosh } from './sfx';
import './launch-sweep.css';

gsap.registerPlugin(SplitText);

const FLY = 1.4; // rocket crossing and the smoke reveal, power2.inOut
// when each word is spoken, in seconds from the start of /sounds/you-are-live.mp3
const BEAT = { you: 0.16, are: 0.44, now: 0.64, live: 1.16 }; // word starts in /sounds/you-are-live.mp3
const VOICE_END = 1.76;
const HOLD = 2.4; // the type card holds this long after the voice starts
const EXIT = 0.9; // the card is pulled off to the right
const MAX_PUFFS = 64; // smoke budget (the pool is reused oldest first)
const RES = 0.5; // smoke canvas resolution (soft smoke needs few pixels)
const ROWS = [
  { key: 'a', words: ['LIVE', 'ON AIR', 'BELL LIVE'], copies: 3, dir: -1, dur: 26 },
  { key: 'c', words: ['YOU ARE NOW LIVE', 'BELL LIVE', 'ON AIR'], copies: 6, dir: -1, dur: 34 },
  { key: 'b', words: ['ON AIR', 'BELL LIVE', 'LIVE'], copies: 3, dir: 1, dur: 30 },
];

// a small seeded random, so the mask's billows and the smoke share one pattern
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// Soft smoke sprites: each is a few overlapping radial blobs (a lumpy billow).
// On dark they are violet and cyan and drawn additively, so dense smoke glows
// white-violet; on light they are white and lavender.
function buildSprites(dark, rand) {
  const N = 128;
  const sprites = [];
  for (let k = 0; k < 4; k += 1) {
    const c = document.createElement('canvas');
    c.width = N;
    c.height = N;
    const g = c.getContext('2d');
    if (!g) break;
    // many soft, low-contrast blobs (no bright cores), so overlapping puffs read
    // as one billowing cloud rather than separate bubbles
    const blobs = 7 + Math.floor(rand() * 3);
    for (let b = 0; b < blobs; b += 1) {
      const ang = rand() * Math.PI * 2;
      const dist = b === 0 ? 0 : N * (0.05 + rand() * 0.11);
      const x = N / 2 + Math.cos(ang) * dist;
      const y = N / 2 + Math.sin(ang) * dist;
      const r = N * (b === 0 ? 0.42 : 0.2 + rand() * 0.1);
      // one colour per blob with a smooth fall-off (a colour change at the rim
      // would draw a ring): the big base blob carries the tint, the rest are near white
      const cyan = b === 3;
      const col = b === 0
        ? (dark ? '139,108,250' : '214,205,254')
        : cyan ? (dark ? '56,189,248' : '214,246,253') : (dark ? (b % 2 ? '196,181,253' : '167,139,250') : '250,249,255');
      const a0 = b === 0 ? (dark ? 0.46 : 0.62) : (dark ? 0.38 : 0.55);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},${a0})`);
      gr.addColorStop(0.5, `rgba(${col},${a0 * 0.62})`);
      gr.addColorStop(0.8, `rgba(${col},${a0 * 0.2})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    sprites.push(c);
  }
  return sprites;
}

// The reveal mask: a solid core the size of the screen whose right edge bulges
// forward in the middle (where the rocket flies) and whose edges are made of
// soft overlapping billows, so the card arrives behind a smoke-shaped edge.
function buildMask({ W, H, E, B, vw }, rand) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(W * RES));
  c.height = Math.max(2, Math.ceil(H * RES));
  const g = c.getContext('2d');
  if (!g) return null;
  g.scale(RES, RES);
  const lag = (y) => B * (Math.abs(y - H / 2) / (H / 2)) ** 1.6; // the edge trails at top and bottom
  const right = (y) => E + vw + B - lag(y);
  g.fillStyle = '#000';
  g.beginPath();
  g.moveTo(E, 0);
  for (let y = 0; y <= H; y += 8) g.lineTo(right(y), y);
  g.lineTo(right(H), H);
  g.lineTo(E, H);
  g.closePath();
  g.fill();
  const lobe = (x, y, r) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.95)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  [-1, 1].forEach((dir) => {
    const edge = (y) => (dir > 0 ? right(y) : E);
    // tight billows along the edge (they hide its straight line)
    let y = -E * 0.3;
    while (y < H + E * 0.3) {
      const r = E * (0.42 + rand() * 0.3);
      lobe(edge(y) + dir * r * (0.05 + rand() * 0.25), y, r);
      y += r * (0.5 + rand() * 0.25);
    }
    // a looser row of smaller puffs further out
    y = rand() * E * 0.5;
    while (y < H) {
      const r = E * (0.18 + rand() * 0.12);
      lobe(edge(y) + dir * E * (0.4 + rand() * 0.2), y, r);
      y += E * (0.5 + rand() * 0.6);
    }
  });
  return c.toDataURL('image/png');
}

function Row({ row }) {
  const copy = (n) => (
    <span className="ls-copy" key={n}>
      {Array.from({ length: row.copies }, (_, i) => row.words.map((w) => (
        <React.Fragment key={`${i}-${w}`}>
          <span className="ls-word">{w}</span>
          <i className="ls-dot" />
        </React.Fragment>
      )))}
    </span>
  );
  return (
    <div className={`ls-row ${row.key}`}>
      <div className="ls-track" data-dir={row.dir} data-dur={row.dur}>{copy(0)}{copy(1)}</div>
    </div>
  );
}

export default function LaunchSweep({ onCover, onDone, subtitle }) {
  const ref = useRef(null);
  const bellPlayer = useRef(null);
  const sub = typeof subtitle === 'string' ? subtitle.trim() : '';

  useGSAP((_, contextSafe) => {
    const root = ref.current;
    const q = gsap.utils.selector(ref);
    const cover = contextSafe(() => onCover?.());
    const done = contextSafe(() => onDone?.());
    const calm = reduced();
    let alive = true;
    let voice = null;
    preloadVoice();

    const reveal = q('.ls-reveal')[0];
    const card = q('.ls-card')[0];
    const rocket = q('.ls-rocket')[0];
    const canvas = q('.ls-smoke')[0];
    const cleanups = [];

    const tl = gsap.timeline({ onComplete: done });

    // the voice gate: the timeline waits at the start of the type card until the
    // clip is actually playing (or a short grace runs out), so the words land on it
    const gateAt = (at) => {
      tl.addPause(at, () => {
        let resumed = false;
        const go = () => { if (!resumed && alive) { resumed = true; tl.play(); } };
        const grace = setTimeout(go, 450);
        playVoice(0.9).then((h) => {
          if (!alive) { h?.stop(); return; }
          voice = h;
          clearTimeout(grace);
          go();
        });
      });
    };

    // the type card, on the voice's beat (shared by both paths below)
    let split = null;
    const typeCard = (T0) => {
      gateAt(T0);
      split = SplitText.create(q('.ls-split')[0], { type: 'words,chars', wordsClass: 'ls-w', charsClass: 'ls-c' });
      gsap.set(split.chars, { transformPerspective: 700, transformOrigin: '50% 100% -0.2em' });
      [BEAT.you, BEAT.are, BEAT.now].forEach((beat, i) => {
        const word = split.words[i];
        if (!word) return;
        tl.from(word.querySelectorAll('.ls-c'), {
          yPercent: 120, rotationX: -95, autoAlpha: 0, duration: 0.6, ease: 'expo.out', stagger: 0.03,
        }, T0 + beat - 0.05);
      });
      // the whole line pushes in slowly while it holds
      tl.fromTo(q('.ls-headline'), { scale: 0.94 }, { scale: 1, duration: HOLD, ease: 'power1.out' }, T0);
      // "live": a gradient word that slams in, a glow that blooms, the bell springs up, a chime
      const L = T0 + BEAT.live;
      tl.fromTo(q('.ls-live'), { autoAlpha: 0, scale: 1.9, yPercent: 12, rotation: -4 }, { autoAlpha: 1, scale: 1, yPercent: 0, rotation: 0, duration: 0.6, ease: 'back.out(2.2)' }, L - 0.06);
      tl.fromTo(q('.ls-glow'), { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.7, ease: EASE.out }, L - 0.02);
      tl.to(q('.ls-glow'), { autoAlpha: 0.55, duration: 0.8, ease: 'sine.inOut' }, L + 0.7);
      tl.fromTo(q('.ls-bell'), { autoAlpha: 0, scale: 0.2, rotation: -35 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.55)' }, L);
      tl.call(() => chime(0.32), null, L);
      // the Lottie sizes its canvas from getBoundingClientRect when it loads, which
      // includes the bell's scale(0.2) start, so it renders blurry; re-measure once settled
      tl.call(() => { try { bellPlayer.current?.resize(); } catch { /* fine */ } }, null, L + 0.92);
      tl.fromTo(q('.ls-rule'), { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: EASE.out }, L - 0.04);
      tl.to(q('.ls-live'), { scale: 1.06, duration: 0.16, ease: 'power2.out', yoyo: true, repeat: 1 }, L + 0.62);
      tl.fromTo(q('.ls-sub'), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: EASE.out }, L + 0.22);
    };

    if (calm) {
      // reduced motion: no rocket, no smoke, no whoosh; a simple crossfade, voice still plays
      gsap.set([rocket, canvas], { autoAlpha: 0 });
      const T0 = 0.35;
      tl.fromTo(reveal, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 })
        .add(cover, 0.25);
      gateAt(T0);
      tl.fromTo(q('.ls-headline'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, T0);
      tl.fromTo(q('.ls-rule, .ls-sub'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, T0 + 0.3);
      tl.call(() => chime(0.28), null, T0 + BEAT.live);
      tl.to(reveal, { autoAlpha: 0, duration: 0.35 }, T0 + HOLD);
      return () => { alive = false; voice?.stop(); };
    }

    // ----- geometry (measured once; the hand-off is too short to chase a resize) -----
    const vw = root.clientWidth || window.innerWidth;
    const H = root.clientHeight || window.innerHeight;
    const R = gsap.utils.clamp(64, 120, Math.min(vw, H) * 0.17); // rocket box
    const E = gsap.utils.clamp(120, 240, vw * 0.32); // billow zone on each side of the card
    const B = Math.min(vw * 0.22, H * 0.18); // how far the middle of the edge leads the top and bottom
    const W = 2 * E + vw + B; // the masked strip that carries the card
    root.style.setProperty('--ls-r', `${R}px`);
    gsap.set(reveal, { left: -E, width: W });
    gsap.set(card, { left: E, width: vw });
    const rand = seeded(0xbe11);
    const mask = buildMask({ W, H, E, B, vw }, rand);
    if (mask) {
      const m = `url(${mask})`;
      Object.assign(reveal.style, { maskImage: m, WebkitMaskImage: m, maskSize: '100% 100%', WebkitMaskSize: '100% 100%', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat' });
    }

    // the rocket's tail runs a little ahead of the billow tips, tethered to them
    // (same ease, same travel), so the reveal always trails inside the smoke
    const G = vw * 0.1 + R * 0.35;
    const tail = 0.16 * R; // where the nozzle sits inside the rocket box
    const rx0 = -1.25 * E + G - tail;
    gsap.set(reveal, { x: -W });
    gsap.set(card, { x: W });
    gsap.set(rocket, { x: rx0, y: 0 });

    // ----- the smoke: a pooled puff simulation drawn from the GSAP ticker -----
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const ctx = canvas.getContext('2d');
    canvas.width = Math.ceil(vw * RES);
    canvas.height = Math.ceil(H * RES);
    const sprites = ctx ? buildSprites(dark, rand) : [];
    const pool = new Array(MAX_PUFFS).fill(null);
    let next = 0;
    let phase = 'idle';
    let lastX = null;
    let lastEx = null;
    let flip = false;
    let painted = false;
    const add = (p) => { pool[next] = p; next = (next + 1) % MAX_PUFFS; };
    const step = Math.max(16, vw / 28);
    const exitStep = Math.max(24, vw / 12);
    const peak = dark ? 0.7 : 0.95;

    // two puffs per step: one in the exhaust line, one thrown above or below so
    // the trail swells to fill the whole height behind the rocket
    const emitTrail = (x, y, t) => {
      add({
        x, y: y + (rand() - 0.5) * 0.06 * H, r0: R * 0.42, r1: H * (0.26 + rand() * 0.14),
        t0: t, life: 1.45 + rand() * 0.5, vx: -vw * (0.18 + rand() * 0.14), k: 2.2, drift: -vw * 0.02,
        vy: (rand() - 0.5) * 0.1 * H, amp: H * (0.01 + rand() * 0.02), freq: 2 + rand() * 2, ph: rand() * 6.28,
        a: peak * (0.85 + rand() * 0.15), spr: Math.floor(rand() * sprites.length), rot: rand() * 6.28, spin: (rand() - 0.5) * 0.6,
      });
      flip = !flip;
      const side = flip ? 1 : -1;
      add({
        x: x - R * 0.3, y: y + side * H * (0.06 + rand() * 0.36), r0: R * 0.55, r1: H * (0.28 + rand() * 0.16),
        t0: t + 0.03, life: 1.35 + rand() * 0.5, vx: -vw * (0.1 + rand() * 0.1), k: 2, drift: -vw * 0.015,
        vy: side * H * (0.03 + rand() * 0.05), amp: H * (0.015 + rand() * 0.02), freq: 1.5 + rand() * 2, ph: rand() * 6.28,
        a: peak * (0.72 + rand() * 0.2), spr: Math.floor(rand() * sprites.length), rot: rand() * 6.28, spin: (rand() - 0.5) * 0.6,
      });
    };
    // the last wisps as the card is pulled off: they ride along with its trailing edge
    const emitWisps = (x, t) => {
      for (let i = 0; i < 2; i += 1) {
        add({
          x: x + rand() * vw * 0.04, y: rand() * H, r0: H * 0.05, r1: H * (0.18 + rand() * 0.08),
          t0: t + i * 0.02, life: 0.8 + rand() * 0.3, vx: vw * (0.1 + rand() * 0.06), k: 3, drift: vw * 0.03,
          vy: (rand() - 0.5) * 0.06 * H, amp: H * 0.015, freq: 2 + rand() * 2, ph: rand() * 6.28,
          a: 0.5 + rand() * 0.15, spr: Math.floor(rand() * sprites.length), rot: rand() * 6.28, spin: (rand() - 0.5) * 0.8,
        });
      }
    };

    const tick = (time) => {
      if (!ctx || !sprites.length) return;
      if (phase === 'fly') {
        const tx = Number(gsap.getProperty(rocket, 'x')) + tail;
        const ty = H / 2 + Number(gsap.getProperty(rocket, 'y'));
        if (lastX === null) lastX = tx;
        while (tx - lastX >= step) {
          lastX += step;
          if (lastX > -R * 0.5 && lastX < vw + R) emitTrail(lastX, ty, time);
        }
      } else if (phase === 'exit') {
        const ex = Number(gsap.getProperty(reveal, 'x')); // the card's trailing edge, in screen x
        if (lastEx === null) lastEx = ex;
        while (ex - lastEx >= exitStep) {
          lastEx += exitStep;
          if (lastEx > -20 && lastEx < vw) emitWisps(lastEx, time);
        }
      }
      let any = false;
      for (let i = 0; i < MAX_PUFFS; i += 1) {
        const p = pool[i];
        if (p && time - p.t0 < p.life) { any = true; break; }
      }
      if (!any && !painted) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      painted = any;
      if (!any) return;
      // normal layering on both themes: overlapping puffs build up to their own
      // lavender-violet tint instead of adding up to a flat white band
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < MAX_PUFFS; i += 1) {
        const p = pool[i];
        if (!p || time < p.t0) continue;
        const age = time - p.t0;
        const u = age / p.life;
        if (u >= 1) continue;
        // swell fast, then keep spreading while it thins
        const r = p.r0 + (p.r1 - p.r0) * (1 - (1 - u) ** 4);
        const x = p.x + (p.vx * (1 - Math.exp(-p.k * age))) / p.k + p.drift * age;
        const y = p.y + p.vy * age + p.amp * Math.sin(age * p.freq + p.ph);
        let a = u < 0.06 ? u / 0.06 : 1;
        if (u > 0.12) { const s = smooth((u - 0.12) / 0.88); a *= (1 - s) * (1 - s); }
        if (a <= 0.004) continue;
        const ang = p.rot + p.spin * age;
        const c = Math.cos(ang) * RES;
        const sn = Math.sin(ang) * RES;
        ctx.globalAlpha = a * p.a;
        ctx.setTransform(c, sn, -sn, c, x * RES, y * RES);
        ctx.drawImage(sprites[p.spr], -r, -r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };
    gsap.ticker.add(tick);
    cleanups.push(() => gsap.ticker.remove(tick));

    // ----- the flight: the rocket pulls the smoke, the smoke pulls the card -----
    tl.call(() => whoosh(0.3, FLY + 0.1), null, 0);
    tl.call(() => { phase = 'fly'; lastX = null; }, null, 0);
    tl.to(rocket, { x: rx0 + W, duration: FLY, ease: 'power2.inOut' }, 0);
    tl.fromTo(rocket, { y: -H * 0.02 }, { y: H * 0.02, duration: FLY / 2, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0);
    tl.to(q('.ls-flame'), { scaleX: 'random(0.8, 1.35)', scaleY: 'random(0.85, 1.1)', duration: 0.06, repeat: Math.round(FLY / 0.06), repeatRefresh: true, ease: 'none' }, 0);
    tl.to(reveal, { x: 0, duration: FLY, ease: 'power2.inOut' }, 0);
    tl.to(card, { x: 0, duration: FLY, ease: 'power2.inOut' }, 0);
    tl.call(() => { phase = 'drift'; }, null, FLY);
    // covered: the room mounts underneath while the smoke thins over the card
    const covered = FLY + 0.04;
    tl.add(cover, covered);

    // the marquee rows drift on their own (endless, so they live outside the timeline)
    q('.ls-track').forEach((el) => {
      const dir = Number(el.dataset.dir);
      gsap.fromTo(el, { xPercent: dir < 0 ? 0 : -50 }, { xPercent: dir < 0 ? -50 : 0, duration: Number(el.dataset.dur), ease: 'none', repeat: -1 });
    });
    tl.fromTo(q('.ls-row'), { autoAlpha: 0, yPercent: (i) => (i === 0 ? -40 : 40) }, { autoAlpha: 1, yPercent: 0, duration: 0.8, ease: EASE.out, stagger: 0.06 }, covered - 0.35);

    const T0 = covered + 0.08;
    typeCard(T0);

    // reveal the room: the type leaves to the right, then the card is pulled off
    // after it through a last wisp of smoke along its trailing edge
    const X = T0 + HOLD;
    tl.to(q('.ls-headline, .ls-rule, .ls-sub'), { x: 120, autoAlpha: 0, duration: 0.45, ease: 'power2.in', stagger: 0.04 }, X);
    tl.to(q('.ls-row'), { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, X);
    tl.call(() => { phase = 'exit'; lastEx = null; }, null, X + 0.05);
    tl.to(reveal, { x: W, duration: EXIT, ease: 'power3.inOut' }, X + 0.05);
    tl.to(card, { x: -W, duration: EXIT, ease: 'power3.inOut' }, X + 0.05);
    tl.call(() => { phase = 'drift'; }, null, X + 0.05 + EXIT);
    tl.to(canvas, { autoAlpha: 0, duration: 0.45, ease: 'power1.out' }, X + EXIT - 0.1);

    // keep the words on the voice: if the clip runs ahead of the picture, catch up
    const sync = () => {
      if (!voice || tl.paused()) return;
      const at = tl.time() - T0;
      if (at < 0 || at > VOICE_END) return;
      const heard = voice.time();
      if (heard - at > 0.06 && heard < VOICE_END) tl.time(T0 + heard);
    };
    gsap.ticker.add(sync);

    return () => {
      alive = false;
      gsap.ticker.remove(sync);
      cleanups.forEach((fn) => fn());
      voice?.stop();
      split?.revert();
    };
  }, { scope: ref });

  return createPortal(
    <div className="ls" ref={ref} aria-hidden="true">
      <div className="ls-reveal">
        <div className="ls-card">
          <div className="ls-stage">
            <div className="ls-rows">
              {ROWS.map((row) => <Row key={row.key} row={row} />)}
            </div>
            <div className="ls-center">
              <div className="ls-headline">
                <h2 className="ls-line">
                  <span className="ls-split">You are now</span>{' '}
                  <span className="ls-live-wrap">
                    <span className="ls-glow" />
                    <span className="ls-live">live</span>
                  </span>
                </h2>
                {/* the ringing bell from the original Bell welcome card */}
                <span className="ls-bell"><DotLottieReact src={BELL_LOTTIE} loop autoplay={!reduced()} dotLottieRefCallback={(p) => { bellPlayer.current = p; }} /></span>
              </div>
              <i className="ls-rule" />
              {sub ? (
                <div className="ls-sub">
                  <Presentation size={18} strokeWidth={2.2} aria-hidden="true" />
                  <span>{sub}</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <canvas className="ls-smoke" />
      <div className="ls-rocket">
        <span className="ls-rocket-halo" />
        <span className="ls-flame" />
        <Rocket className="ls-rocket-icon" strokeWidth={1.9} aria-hidden="true" />
      </div>
    </div>,
    document.body,
  );
}
