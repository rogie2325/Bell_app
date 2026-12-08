// The host's "Launch demo" button. A white lucide rocket sits beside the label,
// turned to point right. On launch it ignites with a short shake, the label
// slides away ahead of it, and the rocket accelerates across the pill with a
// warm flame at its tail and a light trail of white-lavender smoke that thins
// out behind it. Once it clears the pill the label comes back ("Launching").
// The whole flight is one GSAP timeline. While the browser's camera and
// microphone prompt is up (before the flight), the button just stays pressed.
import React, { useEffect, useRef } from 'react';
import { Rocket } from 'lucide-react';
import { BELL_LOTTIE } from './bellLottie';
import { EASE, gsap, magnetic, reduced, useGSAP } from './motion';
import './motion-room.css';

// lucide's Rocket points up and to the right; turned 45deg it flies level, nose right
function RocketIcon({ className, size = 18 }) {
  return <Rocket className={className} size={size} strokeWidth={2.25} aria-hidden="true" />;
}

// puff positions along the flight (fraction across, vertical jitter, size)
const PUFFS = Array.from({ length: 14 }, (_, i) => ({
  at: i / 13,
  dy: [0, -5, 4, -2, 6, -6, 2, 5, -4, 0, 5, -5, 3, -2][i],
  size: [20, 24, 18, 26, 22, 25, 19, 27, 23, 20, 26, 22, 24, 19][i],
}));

const FLYER_W = 30; // .dr-flyer box (motion-room.css)
const IGNITE = 0.38; // ignition shake before lift-off
const TRAVEL = 2.2; // lift-off to clear of the right edge (about 2.6s in all)

export default function LaunchButton({ going, pressed = false, disabled, label, onFlown, compact = false }) {
  const btnRef = useRef(null);
  // fetch the Going live bell and the "You are now live" voice now, so both are
  // cached and start the moment the screen slides over
  useEffect(() => {
    fetch(BELL_LOTTIE).catch(() => {});
    fetch('/sounds/you-are-live.mp3').catch(() => {});
  }, []);
  // told when the rocket has cleared the button, so the screen can slide over
  const flownRef = useRef(onFlown);
  flownRef.current = onFlown;

  // magnetic lean and a soft press while the button can be pressed
  useGSAP((_, contextSafe) => {
    const btn = btnRef.current;
    if (!btn || disabled || reduced()) return undefined;
    // inside the name pill the button stays put (a lean would poke out of the pill)
    const unMagnet = compact ? () => {} : magnetic(btn, 0.14);
    const down = contextSafe(() => gsap.to(btn, { scale: 0.97, duration: 0.14, ease: EASE.soft, overwrite: 'auto' }));
    const up = contextSafe(() => gsap.to(btn, { scale: 1, duration: 0.45, ease: EASE.spring, overwrite: 'auto' }));
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    return () => {
      unMagnet();
      btn.removeEventListener('pointerdown', down);
      btn.removeEventListener('pointerup', up);
      btn.removeEventListener('pointerleave', up);
    };
  }, { dependencies: [disabled], scope: btnRef, revertOnUpdate: true });

  // the launch itself
  useGSAP(() => {
    const btn = btnRef.current;
    if (!going || !btn) return;
    const q = gsap.utils.selector(btn);
    const flyer = q('.dr-flyer')[0];
    const body = q('.dr-flyer-body')[0];
    const flame = q('.dr-flame')[0];
    const puffs = q('.dr-puff');
    const text = q('.dr-launch-text')[0];
    if (!flyer || !body) return;

    gsap.set(puffs, { xPercent: -50, x: 0 });
    if (reduced()) {
      // no flight and no smoke: the label simply changes
      gsap.set([flyer, ...puffs], { autoAlpha: 0 });
      flownRef.current?.();
      return;
    }

    // start exactly where the idle rocket sits beside the label (it hides while going)
    const b = btn.getBoundingClientRect();
    const icon = q('.dr-rocket-icon')[0]?.getBoundingClientRect();
    const W = b.width || btn.offsetWidth || 360;
    const cx = icon && icon.width ? icon.left + icon.width / 2 - b.left : 30;
    const cy = icon && icon.height ? icon.top + icon.height / 2 - (b.top + b.height / 2) : 0;
    const x0 = cx - FLYER_W / 2;
    const x1 = W + 18;

    gsap.set(flyer, { x: x0, y: cy, autoAlpha: 1 });
    gsap.set(body, { rotation: 0, scale: 1, transformOrigin: '50% 50%' });
    gsap.set(flame, { autoAlpha: 0, scaleX: 0.4, scaleY: 0.8 });
    gsap.set(puffs, { scale: 0.2, autoAlpha: 0 });

    const tl = gsap.timeline();

    // ignition: flame lights, the rocket trembles on the pad
    tl.to(flame, { autoAlpha: 1, duration: 0.12, ease: 'power1.out' }, 0);
    tl.fromTo(body, { x: -1 }, { x: 1, duration: 0.045, repeat: 6, yoyo: true, ease: 'sine.inOut' }, 0);
    tl.fromTo(body, { rotation: -2 }, { rotation: 2, duration: 0.06, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 0.02);
    tl.to(body, { x: 0, duration: 0.05, ease: 'none' }, 0.32);

    // the label gets out of the way before the rocket reaches it: it slides
    // right and fades, so the rocket never flies through the words
    if (text) tl.to(text, { x: 14, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, IGNITE - 0.12);

    // lift-off: settle level, a touch bigger, ease into speed
    tl.to(body, { rotation: 0, scale: 1.12, duration: 0.55, ease: 'power2.inOut' }, IGNITE);
    tl.to(flyer, { y: 0, duration: 0.55, ease: 'power2.out' }, IGNITE);
    tl.to(flyer, { x: x1, duration: TRAVEL, ease: 'power1.in' }, IGNITE);

    // flame flicker, a little longer once it is moving
    const flicker = gsap.to(flame, {
      scaleX: 'random(0.75, 1.3)', scaleY: 'random(0.85, 1.1)', duration: 0.06, ease: 'none', repeat: -1, repeatRefresh: true, paused: true,
    });
    tl.add(() => flicker.play(), 0.08);
    tl.add(() => flicker.kill(), IGNITE + TRAVEL);
    tl.add(() => flownRef.current?.(), IGNITE + TRAVEL);

    // the label comes back once the rocket is clear (it now reads "Launching")
    if (text) tl.fromTo(text, { x: -10, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.45, ease: EASE.soft, immediateRender: false }, IGNITE + TRAVEL - 0.1);

    // smoke: a light trail that puffs out as the tail passes, then thins away,
    // so the pill keeps its gradient and the label stays readable
    PUFFS.forEach((p, i) => {
      const px = p.at * W;
      let at;
      if (px + 4 <= x0 + FLYER_W / 2) {
        at = 0.06 + (1 - px / Math.max(1, x0 + FLYER_W / 2)) * (IGNITE + 0.2);
      } else {
        const frac = gsap.utils.clamp(0, 1, (px - 4 - x0) / (x1 - x0));
        at = IGNITE + TRAVEL * Math.sqrt(frac); // inverse of power1.in (quad)
      }
      tl.fromTo(puffs[i],
        { scale: 0.2, autoAlpha: 0, x: 0 },
        { scale: 1.5, autoAlpha: 0.6, x: -6, duration: 0.5, ease: 'power3.out', immediateRender: false },
        at);
      tl.to(puffs[i], { scale: 2, autoAlpha: 0, x: -12, duration: 0.9, ease: 'power1.in' }, at + 0.45);
    });
  }, { dependencies: [going], scope: btnRef, revertOnUpdate: true });

  return (
    <button ref={btnRef} type="submit" className={`dr-pill primary dr-launch ${compact ? 'dr-lobby-btn' : 'wide dr-magnetic'} ${going ? 'going' : ''} ${pressed ? 'pressed' : ''}`} disabled={disabled} aria-busy={pressed || going || undefined}>
      {going && (
        <span className="dr-flight" aria-hidden="true">
          {PUFFS.map((p, i) => (
            <i key={i} className="dr-puff" style={{ left: `${p.at * 100}%`, width: p.size, height: p.size, marginTop: p.dy - p.size / 2 }} />
          ))}
          <span className="dr-flyer">
            <span className="dr-flyer-body">
              <span className="dr-flame" />
              <RocketIcon className="dr-flyer-art" size={18} />
            </span>
          </span>
        </span>
      )}
      <span className="dr-launch-label">
        <RocketIcon className="dr-rocket-icon" size={18} />
        <span className="dr-launch-text">{label}</span>
      </span>
    </button>
  );
}
