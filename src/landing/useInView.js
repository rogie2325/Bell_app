import { useEffect, useState } from 'react';

// True while the element is within `rootMargin` of the viewport.
export function useInView(ref, { rootMargin = '0px', threshold = 0 } = {}) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin, threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin, threshold]);
  return inView;
}

// Becomes true on the visitor's first scroll (shared by every caller), so
// nothing heavy (Remotion, slide fonts) loads before the page is used.
let scrolled = false;
const waiters = new Set();
if (typeof window !== 'undefined') {
  const on = () => { scrolled = true; window.removeEventListener('scroll', on); waiters.forEach((fn) => fn()); waiters.clear(); };
  window.addEventListener('scroll', on, { passive: true });
}
export function useScrolled() {
  const [s, setS] = useState(scrolled);
  useEffect(() => {
    if (scrolled) { setS(true); return undefined; }
    const fn = () => setS(true);
    waiters.add(fn);
    return () => waiters.delete(fn);
  }, []);
  return s;
}

// Mounts heavy pieces near the viewport and drops them when far away:
// returns true once within `near`, false again beyond `far`.
export function useNearMount(ref, { near = '100% 0px', far = '200% 0px' } = {}) {
  const isNear = useInView(ref, { rootMargin: near });
  const withinFar = useInView(ref, { rootMargin: far });
  const used = useScrolled();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (isNear && used) setMounted(true);
    else if (!withinFar) setMounted(false);
  }, [isNear, withinFar, used]);
  return mounted;
}

export const useMedia = (query) => {
  const get = () => typeof window !== 'undefined' && window.matchMedia(query).matches;
  const [m, setM] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
};
