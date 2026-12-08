// Shared hooks for slide layouts.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { continueRender, delayRender } from 'remotion';
import { fontsAreLoaded, fontsLoaded } from './fonts';

// Waits for the slide fonts before measuring, so text fitting uses real
// metrics. Rendering is held (delayRender) until the fonts are ready.
export function useFontsReady() {
  const [ready, setReady] = useState(fontsAreLoaded);
  const handle = useRef(null);
  if (!ready && handle.current === null && typeof window !== 'undefined') handle.current = delayRender('slide fonts');
  useEffect(() => {
    if (ready) return undefined;
    let live = true;
    fontsLoaded.then(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [ready]);
  useEffect(() => {
    if (ready && handle.current !== null) { continueRender(handle.current); handle.current = -1; }
  }, [ready]);
  useEffect(() => () => { if (handle.current !== null && handle.current !== -1) continueRender(handle.current); }, []);
  return ready;
}

// Shrinks the CSS variable --fit on boxRef (from 1 down to `min`) until innerRef
// fits inside boxRef. Size text with calc(Npx * var(--fit)) inside the box.
export function useFit(boxRef, innerRef, deps, { min = 0.5, step = 0.04 } = {}) {
  const fontsReady = useFontsReady();
  const [fit, setFit] = useState(1);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    let s = 1;
    box.style.setProperty('--fit', '1');
    const over = () => inner.offsetHeight > box.clientHeight + 0.5 || inner.scrollWidth > box.clientWidth + 0.5;
    for (let i = 0; i < 24 && s > min && over(); i++) {
      s = Math.max(min, Math.round((s - step) * 100) / 100);
      box.style.setProperty('--fit', String(s));
    }
    setFit(s);
  }, [...deps, fontsReady]); // eslint-disable-line react-hooks/exhaustive-deps
  return fit;
}
