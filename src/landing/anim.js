// Motion setup for the landing: one GSAP instance with the plugins it uses,
// the media queries every section branches on, and the shared helpers.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip, useGSAP);
ScrollTrigger.config({ ignoreMobileResize: true });
gsap.config({ nullTargetWarn: false });

export const Q = {
  desk: '(min-width: 900px) and (prefers-reduced-motion: no-preference)',
  phone: '(max-width: 899px) and (prefers-reduced-motion: no-preference)',
  reduce: '(prefers-reduced-motion: reduce)',
  fine: '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
};

export const reduced = () => typeof window !== 'undefined' && window.matchMedia?.(Q.reduce).matches;

// Under reduced motion every reveal is a short fade, nothing moves.
export function fadeFallback(root) {
  if (!root) return;
  const els = root.querySelectorAll('[data-reveal]');
  if (!els.length) return;
  gsap.set(els, { autoAlpha: 0 });
  ScrollTrigger.batch(els, { start: 'top 90%', once: true, onEnter: (b) => gsap.to(b, { autoAlpha: 1, duration: 0.4, stagger: 0.06 }) });
}

// Fade-up for [data-reveal] pieces when motion is allowed.
export function revealUp(root, { y = 12, start = 'top 85%' } = {}) {
  if (!root) return;
  const els = root.querySelectorAll('[data-reveal]');
  if (!els.length) return;
  gsap.set(els, { autoAlpha: 0, y });
  ScrollTrigger.batch(els, { start, once: true, onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06, overwrite: true }) });
}

// The bell rings at three moments per visit and never more: page load, the
// example booking, the closing tagline. Each moment rings once.
const rung = new Set();
export function ringBell(el, moment) {
  if (!el || rung.has(moment) || rung.size >= 3 || reduced()) return null;
  rung.add(moment);
  const body = el.querySelector('.rm-body');
  const clap = el.querySelector('.rm-clap');
  const rings = el.querySelectorAll('.rm-ring');
  const tl = gsap.timeline();
  tl.to(body, { keyframes: { rotation: [0, 16, -12, 8, -4, 0] }, duration: 0.9, ease: 'sine.inOut', transformOrigin: '50% 8%' }, 0)
    .to(clap, { keyframes: { x: [0, -3, 3, -2, 1, 0] }, duration: 0.9, ease: 'sine.inOut' }, 0.05)
    .fromTo(rings, { scale: 0.6, autoAlpha: 0.5 }, { scale: 1.9, autoAlpha: 0, duration: 1.1, stagger: 0.18, ease: 'power2.out' }, 0);
  return tl;
}

// Hovering the wordmark rings the bell and plays its chime (two strikes, like
// the swing). It does not count toward the three ring moments above. Browsers
// only allow the sound once the visitor has clicked or pressed a key on the
// page; until then the bell rings silently.
let chime = null;
let lastRing = 0;
export function ringHover(el, { sound = true } = {}) {
  if (!el || reduced()) return;
  const now = performance.now();
  if (now - lastRing < 1400) return;
  lastRing = now;
  const body = el.querySelector('.rm-body');
  const clap = el.querySelector('.rm-clap');
  const rings = el.querySelectorAll('.rm-ring');
  gsap.timeline({ defaults: { overwrite: 'auto' } })
    .to(body, { keyframes: { rotation: [0, 20, -16, 12, -8, 4, 0] }, duration: 1.15, ease: 'sine.inOut', transformOrigin: '50% 8%' }, 0)
    .to(clap, { keyframes: { x: [0, -3.5, 3.5, -2.5, 2, -1, 0] }, duration: 1.15, ease: 'sine.inOut' }, 0.04)
    .fromTo(rings, { scale: 0.6, autoAlpha: 0.55 }, { scale: 2, autoAlpha: 0, duration: 1.1, stagger: 0.16, ease: 'power2.out' }, 0);
  if (!sound) return;
  try {
    if (!chime) { chime = new Audio('/landing/bell-ring.mp3'); chime.volume = 0.5; }
    chime.currentTime = 0;
    chime.play()?.catch(() => {});
  } catch { /* no audio: the bell still rings */ }
}

// Display type answers the pointer: the letters under it lift and take the
// brand gradient, then settle. `el` must already hold SplitText chars with the
// class "ht-c" (see splitHover, or pass charsClass: 'ht-c' to your own split).
// Listeners are delegated, so chars recreated by autoSplit keep working.
const HT_FROM = [124, 58, 237];
const HT_TO = [8, 145, 178];
export function hoverType(el) {
  if (!el || !window.matchMedia(Q.fine).matches) return () => {};
  let last = null;
  const over = (e) => {
    const c = e.target.closest?.('.ht-c');
    if (!c || c === last || !el.contains(c)) return;
    last = c;
    const chars = [...el.querySelectorAll('.ht-c')];
    const i = chars.indexOf(c);
    const base = getComputedStyle(el).color;
    for (let d = -2; d <= 2; d += 1) {
      const t = chars[i + d];
      if (!t) continue;
      const k = [1, 0.55, 0.25][Math.abs(d)];
      const m = chars.length > 1 ? (i + d) / (chars.length - 1) : 0;
      const tint = `rgb(${HT_FROM.map((v, n) => Math.round(v + (HT_TO[n] - v) * m)).join(',')})`;
      gsap.timeline({ delay: Math.abs(d) * 0.03 })
        .to(t, { y: `${-0.07 * k}em`, rotation: d * 2.5 * k, color: tint, duration: 0.16, ease: 'power2.out', overwrite: 'auto' })
        .to(t, { y: 0, rotation: 0, color: base, duration: 0.6, ease: 'elastic.out(1, 0.45)', clearProps: 'color' });
    }
  };
  const leave = () => { last = null; };
  el.addEventListener('pointerover', over);
  el.addEventListener('pointerleave', leave);
  el.classList.add('ht');
  return () => { el.removeEventListener('pointerover', over); el.removeEventListener('pointerleave', leave); el.classList.remove('ht'); };
}
// Split a plain heading into chars and make it answer the pointer. Returns a cleanup.
export function splitHover(el, { aria = 'auto' } = {}) {
  if (!el || !window.matchMedia(Q.fine).matches) return () => {};
  const split = SplitText.create(el, { type: 'words,chars', charsClass: 'ht-c', aria });
  const off = hoverType(el);
  return () => { off(); split.revert(); };
}

// Magnetic pull on a primary pill (fine pointers only). Returns a cleanup.
export function magnetic(el) {
  if (!el || !window.matchMedia(Q.fine).matches) return () => {};
  const label = el.querySelector('.mag-label');
  const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' });
  const lx = label ? gsap.quickTo(label, 'x', { duration: 0.6, ease: 'power3' }) : null;
  const ly = label ? gsap.quickTo(label, 'y', { duration: 0.6, ease: 'power3' }) : null;
  const clamp = gsap.utils.clamp(-10, 10);
  let rect = null;
  const enter = () => { rect = el.getBoundingClientRect(); };
  const move = (e) => {
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    xTo(clamp(dx * 0.25)); yTo(clamp(dy * 0.35));
    if (lx) { lx(clamp(dx * 0.12)); ly(clamp(dy * 0.15)); }
  };
  const leave = () => { rect = null; xTo(0); yTo(0); if (lx) { lx(0); ly(0); } };
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
  };
}

export { gsap, ScrollTrigger, SplitText, Flip, useGSAP };

// the verification harness reads the triggers through ?st-debug (never set by the page)
if (typeof window !== 'undefined' && /[?&]st-debug\b/.test(window.location.search)) window.__ST = ScrollTrigger;
