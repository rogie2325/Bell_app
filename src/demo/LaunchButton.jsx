// The host's "Launch demo" button. A full-colour rocket sits sideways beside the
// label; on launch it ignites with a short shake, tilts over as it takes off,
// accelerates across inside the button with a flickering flame and leaves a
// trail of smoke puffs (spawned as the tail passes) that swell until the smoke
// fills the button. The whole flight is one GSAP timeline.
import React, { useEffect, useRef } from 'react';
import { BELL_LOTTIE } from './bellLottie';
import { EASE, gsap, magnetic, reduced, useGSAP } from './motion';
import './motion-room.css';

// Rocket pointing right: red nose and fins, white body, grey band, window and nozzle.
export function RocketArt({ className, style }) {
  return (
    <svg className={className} style={style} viewBox="0 0 64 32" aria-hidden="true">
      <path d="M16 9 L5 0.5 Q10 0 22 7 Z" fill="#dc2626" />
      <path d="M16 23 L5 31.5 Q10 32 22 25 Z" fill="#dc2626" />
      <rect x="5" y="11" width="7" height="10" rx="2" fill="#6b7280" />
      <path d="M10 9 H44 C52 9 58 12.5 62 16 C58 19.5 52 23 44 23 H10 Q7.5 16 10 9 Z" fill="#ffffff" />
      <path d="M10 16 H62 C58 19.5 52 23 44 23 H10 Q8.6 19.5 10 16 Z" fill="#e5e7eb" />
      <path d="M44 9 C52 9 58 12.5 62 16 C58 19.5 52 23 44 23 Q46.5 16 44 9 Z" fill="#ef4444" />
      <path d="M53 11.2 C57 12.6 60 14.3 62 16 C60 17.7 57 19.4 53 20.8 Q55 16 53 11.2 Z" fill="#b91c1c" opacity="0.35" />
      <rect x="17" y="9" width="4" height="14" fill="#9ca3af" />
      <path d="M22 15 L12 16 L22 17 Z" fill="#b91c1c" />
      <circle cx="33" cy="16" r="4.6" fill="#6b7280" />
      <circle cx="33" cy="16" r="3.1" fill="#bfdbfe" />
      <circle cx="32" cy="15" r="1.1" fill="#ffffff" />
    </svg>
  );
}

// puff positions along the flight (fraction across, vertical jitter, size)
const PUFFS = Array.from({ length: 18 }, (_, i) => ({
  at: i / 17,
  dy: [0, -7, 5, -3, 8, -8, 2, 6, -5, 0, 7, -6, 3, -2, 6, -7, 1, 4][i],
  size: [34, 40, 30, 44, 36, 42, 32, 46, 38, 34, 44, 36, 40, 32, 46, 38, 42, 36][i],
}));

const FLYER_W = 52; // .dr-flyer box (demo.css)
const IGNITE = 0.38; // ignition shake before lift-off
const TRAVEL = 2.2; // lift-off to clear of the right edge (about 2.6s in all)

export default function LaunchButton({ going, disabled, label, onFlown, compact = false }) {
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
    if (!flyer || !body) return;

    gsap.set(puffs, { xPercent: -50, x: 0 });
    if (reduced()) {
      // no flight: the smoke is simply there
      gsap.set(flyer, { autoAlpha: 0 });
      gsap.set(puffs, { scale: 2.7, autoAlpha: 1 });
      flownRef.current?.();
      return;
    }

    // start exactly where the idle rocket sits beside the label (it hides while going)
    const b = btn.getBoundingClientRect();
    const icon = q('.dr-rocket-icon')[0]?.getBoundingClientRect();
    const W = b.width || btn.offsetWidth || 360;
    const cx = icon && icon.width ? icon.left + icon.width / 2 - b.left : 36;
    const cy = icon && icon.height ? icon.top + icon.height / 2 - (b.top + b.height / 2) : 0;
    const x0 = cx - FLYER_W / 2;
    const x1 = W + 14;
    // the idle rocket points sideways, so its width sets the starting size
    const startScale = icon && icon.width ? Math.min(1, icon.width / FLYER_W) : 0.7;

    gsap.set(flyer, { x: x0, y: cy, autoAlpha: 1 });
    gsap.set(body, { rotation: 0, scale: startScale, transformOrigin: '50% 50%' });
    gsap.set(flame, { autoAlpha: 0, scaleX: 0.4, scaleY: 0.8 });
    gsap.set(puffs, { scale: 0.2, autoAlpha: 0 });

    const tl = gsap.timeline();

    // ignition: flame lights, the rocket trembles on the pad
    tl.to(flame, { autoAlpha: 1, duration: 0.12, ease: 'power1.out' }, 0);
    tl.fromTo(body, { x: -1.2 }, { x: 1.2, duration: 0.045, repeat: 6, yoyo: true, ease: 'sine.inOut' }, 0);
    tl.fromTo(body, { rotation: -2 }, { rotation: 2, duration: 0.06, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 0.02);
    tl.to(body, { x: 0, duration: 0.05, ease: 'none' }, 0.32);

    // lift-off: settle level, grow to full size, ease into speed
    tl.to(body, { rotation: 0, scale: 1, duration: 0.55, ease: 'power2.inOut' }, IGNITE);
    tl.to(flyer, { y: 0, duration: 0.55, ease: 'power2.out' }, IGNITE);
    tl.to(flyer, { x: x1, duration: TRAVEL, ease: 'power1.in' }, IGNITE);

    // flame flicker, a little longer once it is moving
    const flicker = gsap.to(flame, {
      scaleX: 'random(0.75, 1.3)', scaleY: 'random(0.85, 1.1)', duration: 0.06, ease: 'none', repeat: -1, repeatRefresh: true, paused: true,
    });
    tl.add(() => flicker.play(), 0.08);
    tl.add(() => flicker.kill(), IGNITE + TRAVEL);
    tl.add(() => flownRef.current?.(), IGNITE + TRAVEL);

    // smoke: puffs behind the pad billow out at ignition, the rest appear as the tail passes them
    PUFFS.forEach((p, i) => {
      const px = p.at * W;
      let at;
      if (px + 6 <= x0 + FLYER_W / 2) {
        at = 0.06 + (1 - px / Math.max(1, x0 + FLYER_W / 2)) * (IGNITE + 0.2);
      } else {
        const frac = gsap.utils.clamp(0, 1, (px - 6 - x0) / (x1 - x0));
        at = IGNITE + TRAVEL * Math.sqrt(frac); // inverse of power1.in (quad)
      }
      tl.fromTo(puffs[i],
        { scale: 0.2, autoAlpha: 0, x: 0 },
        { scale: 2.7, autoAlpha: 1, x: -8, duration: 2, ease: 'power3.out', immediateRender: false },
        at);
      // once full, the smoke breathes
      tl.to(puffs[i], { x: -2, y: -3, duration: 3.6, ease: 'sine.inOut', repeat: -1, yoyo: true }, at + 2);
    });
  }, { dependencies: [going], scope: btnRef, revertOnUpdate: true });

  return (
    <button ref={btnRef} type="submit" className={`dr-pill primary dr-launch ${compact ? 'dr-lobby-btn' : 'wide dr-magnetic'} ${going ? 'going' : ''}`} disabled={disabled}>
      {going && (
        <span className="dr-flight" aria-hidden="true">
          {PUFFS.map((p, i) => (
            <i key={i} className="dr-puff" style={{ left: `${p.at * 100}%`, width: p.size, height: p.size, marginTop: p.dy - p.size / 2 }} />
          ))}
          <span className="dr-flyer">
            <span className="dr-flyer-body">
              <span className="dr-flame" />
              <RocketArt className="dr-flyer-art" />
            </span>
          </span>
        </span>
      )}
      <span className="dr-launch-label">
        <RocketArt className="dr-rocket-icon" />
        {label}
      </span>
    </button>
  );
}
