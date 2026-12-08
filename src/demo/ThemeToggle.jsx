// Round glass pill that switches between light and dark. Every instance reads
// the same theme store, so they all flip together. The sun and moon swap with
// a short rotate and fade (snapped under reduced motion).
import React, { useRef } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme, toggleTheme } from './theme';
import { gsap, useGSAP, EASE, DUR, reduced } from './motion';
import './theme-toggle.css';

export default function ThemeToggle({ className = '', size = 17 }) {
  const theme = useTheme();
  const dark = theme === 'dark';
  const ref = useRef(null);
  const first = useRef(true);

  useGSAP(() => {
    const q = gsap.utils.selector(ref);
    const show = q(dark ? '.tt-sun' : '.tt-moon');
    const hide = q(dark ? '.tt-moon' : '.tt-sun');
    if (first.current || reduced()) {
      first.current = false;
      gsap.set(show, { autoAlpha: 1, rotation: 0, scale: 1 });
      gsap.set(hide, { autoAlpha: 0, rotation: 0, scale: 1 });
      return;
    }
    gsap.to(hide, { autoAlpha: 0, rotation: dark ? -90 : 90, scale: 0.6, duration: DUR.xs + 0.04, ease: EASE.soft, overwrite: 'auto' });
    gsap.fromTo(show, { autoAlpha: 0, rotation: dark ? 90 : -90, scale: 0.6 },
      { autoAlpha: 1, rotation: 0, scale: 1, duration: DUR.sm + 0.08, delay: 0.06, ease: EASE.spring, overwrite: 'auto' });
  }, { dependencies: [dark], scope: ref });

  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" ref={ref} className={`theme-toggle ${className}`.trim()} onClick={toggleTheme}
      aria-label={label} title={label} aria-pressed={dark}>
      <Sun className="tt-icon tt-sun" size={size} aria-hidden="true" />
      <Moon className="tt-icon tt-moon" size={size} aria-hidden="true" />
    </button>
  );
}
