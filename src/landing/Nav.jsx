// The nav is one small glass pill, centred at the top: the bell and the
// wordmark. Hovering it (or tapping it, or focusing it from the keyboard) rings
// the bell and drops the menu down beneath it: the section links, the theme
// toggle, sign in and the call to action. Escape or a tap outside closes it.
import React, { forwardRef, useEffect, useRef, useState } from 'react';
import ThemeToggle from '../demo/ThemeToggle';
import RingMark from './RingMark';
import { StartLink, SignInLink } from './links';
import { ScrollTrigger, useGSAP, reduced, ringHover } from './anim';

const ANCHORS = [
  { href: '#top', label: 'Top' },
  { href: '#how', label: 'How it works' },
  { href: '#room', label: 'In the room' },
  { href: '#results', label: 'Results' },
];

const goTo = (hash) => {
  const el = document.querySelector(hash);
  if (!el) return;
  el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', hash);
};

const Nav = forwardRef(function Nav({ signedIn }, markRef) {
  const rootRef = useRef(null);
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const closeT = useRef(0);
  const [open, setOpen] = useState(false);

  useGSAP(() => {
    ScrollTrigger.create({ start: 80, end: () => ScrollTrigger.maxScroll(window) + 10, refreshPriority: -2, toggleClass: { targets: navRef.current, className: 'is-scrolled' } });
  }, { scope: navRef });

  const show = (ring) => {
    clearTimeout(closeT.current);
    setOpen((was) => {
      if (!was && ring) ringHover(pillRef.current);
      return true;
    });
  };
  const hideSoon = () => {
    clearTimeout(closeT.current);
    closeT.current = setTimeout(() => setOpen(false), 220);
  };
  useEffect(() => () => clearTimeout(closeT.current), []);

  // Escape and a tap outside close the menu
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      pillRef.current?.focus();
    };
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  const onAnchor = (e, href) => {
    e.preventDefault();
    setOpen(false);
    goTo(href);
  };

  return (
    <header ref={rootRef} className="lp-header"
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') hideSoon(); }}
      onBlur={(e) => { if (!rootRef.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <nav ref={navRef} className={`lp-nav glass${open ? ' is-open' : ''}`} aria-label="Main">
        <button ref={pillRef} type="button" className="lp-brand lp-pill" aria-expanded={open} aria-controls="lp-menu" aria-label="Bell Live menu"
          onClick={(e) => {
            // a mouse has already opened it by hovering: a click never shuts it. Touch and keyboard toggle.
            if (e.nativeEvent.pointerType === 'mouse' || !open) show(true); else setOpen(false);
          }}>
          <RingMark ref={markRef} size={28} />
          <span className="lp-brand-name">Bell Live</span>
        </button>
      </nav>
      <div id="lp-menu" className={`lp-drop glass${open ? ' is-open' : ''}`} aria-hidden={!open} inert={!open}>
        <ul className="lp-drop-links">
          {ANCHORS.map((a, i) => (
            <li key={a.href} style={{ '--i': i }}><a className="lp-drop-item" href={a.href} onClick={(e) => onAnchor(e, a.href)}>{a.label}</a></li>
          ))}
        </ul>
        <div className="lp-drop-foot" style={{ '--i': ANCHORS.length }}>
          <ThemeToggle className="lp-tt" />
          {!signedIn && <SignInLink className="lp-btn lp-btn--text lp-drop-signin" />}
          <StartLink signedIn={signedIn} className="lp-btn lp-btn--primary lp-btn--nav lp-drop-cta" icon={false} />
        </div>
      </div>
    </header>
  );
});

export default Nav;
