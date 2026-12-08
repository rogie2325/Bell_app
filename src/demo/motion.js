// One motion language for the studio, the lobby and the room, built on GSAP.
// Every helper respects prefers-reduced-motion (it snaps to the end state),
// animates transforms and opacity only, and is meant to run inside useGSAP
// with a scope so selectors never reach outside their component.
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);
// pieces come and go (counts, toasts, slides), so a tween that finds nothing is normal, not a warning
gsap.config({ nullTargetWarn: false });

export const EASE = {
  out: 'expo.out', // entrances
  soft: 'power3.out', // small moves
  inOut: 'power2.inOut', // things that travel
  spring: 'back.out(1.6)', // pops (badges, pills)
};
export const DUR = { xs: 0.18, sm: 0.32, md: 0.6, lg: 0.9 };

export const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Rise and fade a set of elements in, staggered.
export function reveal(targets, opts = {}) {
  if (reduced()) return gsap.set(targets, { autoAlpha: 1, clearProps: 'transform' });
  return gsap.from(targets, {
    autoAlpha: 0, y: opts.y ?? 18, scale: opts.scale ?? 1, filter: opts.blur ? 'blur(8px)' : undefined,
    duration: opts.duration ?? DUR.md, ease: opts.ease ?? EASE.out, stagger: opts.stagger ?? 0.06, delay: opts.delay ?? 0,
    clearProps: 'filter',
  });
}

// A pill or card pops in with a little spring.
export function pop(targets, opts = {}) {
  if (reduced()) return gsap.set(targets, { autoAlpha: 1, scale: 1 });
  return gsap.from(targets, { autoAlpha: 0, scale: opts.from ?? 0.85, duration: opts.duration ?? 0.5, ease: EASE.spring, stagger: opts.stagger ?? 0.05, delay: opts.delay ?? 0, clearProps: 'transform' });
}

// Magnetic hover for primary buttons: the button leans toward the pointer.
// Returns a cleanup. Call from inside useGSAP and return its result.
export function magnetic(el, strength = 0.18) {
  if (!el || reduced() || !window.matchMedia?.('(hover: hover)').matches) return () => {};
  const x = gsap.quickTo(el, 'x', { duration: 0.4, ease: EASE.soft });
  const y = gsap.quickTo(el, 'y', { duration: 0.4, ease: EASE.soft });
  const move = (e) => {
    const r = el.getBoundingClientRect();
    // a lean, never a drift: wide buttons stay lined up with what sits above them
    x(gsap.utils.clamp(-6, 6, (e.clientX - (r.left + r.width / 2)) * strength));
    y(gsap.utils.clamp(-4, 4, (e.clientY - (r.top + r.height / 2)) * strength * 1.4));
  };
  const leave = () => { x(0); y(0); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
}

export { gsap, useGSAP };
