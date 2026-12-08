// The hand-off from the lobby to the call. After the button's rocket clears
// the button, a bigger rocket streaks across the screen trailing smoke (with a
// whoosh), and three layers slide over behind it at different speeds
// (parallax). Once the screen is covered the room mounts underneath (onCover)
// and the covered screen turns into a kinetic type card: an announcer says
// "You are now live" and each word lands on its beat, "live" in the brand
// gradient with the ringing bell beside it and a chime, over slow marquee rows.
// Then the layers carry on to the right and reveal the room (onDone).
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { SplitText } from 'gsap/SplitText';
import { Presentation } from 'lucide-react';
import { EASE, gsap, reduced, useGSAP } from './motion';
import { RocketArt } from './LaunchButton';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { BELL_LOTTIE } from './bellLottie';
import { chime, playVoice, preloadVoice, whoosh } from './sfx';
import './launch-sweep.css';

gsap.registerPlugin(SplitText);

const PUFFS = Array.from({ length: 12 }, (_, i) => ({ at: (i + 0.5) / 12, dy: [0, -18, 12, -8, 20, -22, 6, 16, -12, 2, 18, -16][i], size: [90, 120, 80, 140, 100, 130, 90, 150, 110, 95, 135, 105][i] }));
const FLY = 1.25; // rocket crossing, power2.inOut
// when each word is spoken, in seconds from the start of /sounds/you-are-live.mp3
const BEAT = { you: 0.16, are: 0.44, now: 0.64, live: 1.16 }; // word starts in /sounds/you-are-live.mp3
const VOICE_END = 1.76;
const HOLD = 2.4; // the type card holds this long after the voice starts
const ROWS = [
  { key: 'a', words: ['LIVE', 'ON AIR', 'BELL DEMO'], copies: 3, dir: -1, dur: 26 },
  { key: 'c', words: ['YOU ARE NOW LIVE', 'BELL DEMO', 'ON AIR'], copies: 6, dir: -1, dur: 34 },
  { key: 'b', words: ['ON AIR', 'BELL DEMO', 'LIVE'], copies: 3, dir: 1, dur: 30 },
];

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
    const q = gsap.utils.selector(ref);
    const cover = contextSafe(() => onCover?.());
    const done = contextSafe(() => onDone?.());
    const calm = reduced();
    let alive = true;
    let voice = null;
    preloadVoice();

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

    if (calm) {
      // reduced motion: no rocket, no whoosh, no parallax; simple fades, voice still plays
      gsap.set(q('.ls-layer.back, .ls-layer.mid, .ls-rocket, .ls-puff'), { autoAlpha: 0 });
      const T0 = 0.35;
      tl.fromTo(q('.ls-layer.front'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 })
        .add(cover, 0.25);
      gateAt(T0);
      tl.fromTo(q('.ls-headline'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, T0);
      tl.fromTo(q('.ls-rule, .ls-sub'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, T0 + 0.3);
      tl.call(() => chime(0.28), null, T0 + BEAT.live);
      tl.to(q('.ls-layer.front'), { autoAlpha: 0, duration: 0.35 }, T0 + HOLD);
      return () => { alive = false; voice?.stop(); };
    }

    const vw = window.innerWidth;
    const layers = q('.ls-layer');
    gsap.set(layers, { xPercent: -115 });
    gsap.set(q('.ls-rocket'), { x: -vw * 0.2 });
    gsap.set(q('.ls-puff'), { scale: 0.2, autoAlpha: 0 });

    const flyEase = gsap.parseEase('power2.inOut');
    // when the rocket reaches a fraction of its path (inverse of its ease)
    const when = (frac) => { let lo = 0; let hi = 1; for (let k = 0; k < 18; k += 1) { const m = (lo + hi) / 2; if (flyEase(m) < frac) lo = m; else hi = m; } return lo * FLY; };
    // the rocket crosses first, with a whoosh that pans along with it
    tl.call(() => whoosh(0.3, FLY + 0.15), null, 0);
    tl.to(q('.ls-rocket'), { x: vw * 1.15 + 100, duration: FLY, ease: 'power2.inOut' }, 0);
    tl.to(q('.ls-flame'), { scaleX: 'random(0.8, 1.35)', scaleY: 'random(0.85, 1.1)', duration: 0.06, repeat: Math.round(FLY / 0.06), repeatRefresh: true, ease: 'none' }, 0);
    // smoke blooms the moment its spot is passed (rocket path runs -0.2vw to 1.15vw)
    q('.ls-puff').forEach((el, i) => {
      tl.to(el, { scale: 1, autoAlpha: 0.95, duration: 0.7, ease: 'power3.out' }, when((PUFFS[i].at + 0.2) / 1.35));
    });
    // the layers slide over in step with it, each just behind the last (parallax)
    tl.to(layers, { xPercent: 0, duration: FLY, ease: 'power2.inOut', stagger: 0.08 }, 0.06);
    // covered: the room mounts underneath
    const covered = 0.06 + 0.16 + FLY;
    tl.add(cover, covered);
    tl.to(q('.ls-puff'), { autoAlpha: 0, duration: 0.4, ease: 'power1.out' }, covered - 0.2);

    // the marquee rows drift on their own (endless, so they live outside the timeline)
    q('.ls-track').forEach((el) => {
      const dir = Number(el.dataset.dir);
      gsap.fromTo(el, { xPercent: dir < 0 ? 0 : -50 }, { xPercent: dir < 0 ? -50 : 0, duration: Number(el.dataset.dur), ease: 'none', repeat: -1 });
    });
    tl.fromTo(q('.ls-row'), { autoAlpha: 0, yPercent: (i) => (i === 0 ? -40 : 40) }, { autoAlpha: 1, yPercent: 0, duration: 0.8, ease: EASE.out, stagger: 0.06 }, covered - 0.35);

    // the type card, on the voice's beat
    const T0 = covered + 0.08;
    gateAt(T0);
    const split = SplitText.create(q('.ls-split')[0], { type: 'words,chars', wordsClass: 'ls-w', charsClass: 'ls-c' });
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

    // reveal: the type leaves to the right, the front layer goes first, the rest trail it
    const E = T0 + HOLD;
    tl.to(q('.ls-headline, .ls-rule, .ls-sub'), { x: 120, autoAlpha: 0, duration: 0.45, ease: 'power2.in', stagger: 0.04 }, E);
    tl.to(q('.ls-row'), { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, E);
    tl.to([...layers].reverse(), { xPercent: 115, duration: 0.85, ease: 'power3.inOut', stagger: 0.08 }, E + 0.05);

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
      voice?.stop();
      split.revert();
    };
  }, { scope: ref });

  return createPortal(
    <div className="ls" ref={ref} aria-hidden="true">
      <div className="ls-layer back" />
      <div className="ls-layer mid" />
      <div className="ls-layer front">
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
      {PUFFS.map((p, i) => <i key={i} className="ls-puff" style={{ left: `${p.at * 100}%`, width: p.size, height: p.size, marginTop: p.dy - p.size / 2, marginLeft: -p.size / 2 }} />)}
      <div className="ls-rocket">
        <span className="ls-flame" />
        <RocketArt className="ls-rocket-art" />
      </div>
    </div>,
    document.body,
  );
}
