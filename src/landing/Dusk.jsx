// The dusk band: the AI agents teaser, then the closing tagline. Dark in both
// themes; the nav switches to dark glass while it is on screen.
import React, { useEffect, useRef } from 'react';
import { Bot } from 'lucide-react';
import RingMark from './RingMark';
import { StartLink, SignInLink } from './links';
import { gsap, ScrollTrigger, SplitText, Q, useGSAP, ringBell, ringHover, hoverType, fadeFallback } from './anim';

export function Soon() {
  const root = useRef(null);
  const tileRef = useRef(null);
  const vidRef = useRef(null);
  // the preview plays muted while the tile is on screen (never under reduced motion or Save-Data)
  useEffect(() => {
    const v = vidRef.current;
    if (!v || !tileRef.current || window.matchMedia(Q.reduce).matches || navigator.connection?.saveData) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.4) v.play()?.catch(() => {});
      else v.pause();
    }, { threshold: [0, 0.4] });
    io.observe(tileRef.current);
    return () => io.disconnect();
  }, []);
  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    // the nav reads dark glass from here to the end of the page
    const nav = document.querySelector('.lp-nav');
    if (nav) ScrollTrigger.create({ trigger: root.current, start: 'top 64px', end: () => ScrollTrigger.maxScroll(window) + 10, refreshPriority: -1, toggleClass: { targets: nav, className: 'is-dusk' } });
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const offH = hoverType(q('.sn-h2')[0]);
      SplitText.create(q('.sn-h2')[0], { type: 'lines,chars', charsClass: 'ht-c', mask: 'lines', autoSplit: true, aria: 'auto', onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: q('.sn-h2')[0], start: 'top 80%', once: true } }) });
      gsap.from(q('.sn-fade'), { autoAlpha: 0, y: 12, duration: 0.5, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: root.current, start: 'top 75%', once: true } });
      gsap.fromTo(q('.dusk-horizon'), { autoAlpha: 0, scaleX: 0.6 }, { autoAlpha: 1, scaleX: 1, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top 80%', end: 'top 20%', scrub: true } });
      gsap.fromTo(q('.sn-wave i'), { scaleY: 0.35 }, { scaleY: 1, duration: 0.5, stagger: 0.08, repeat: 5, yoyo: true, ease: 'sine.inOut', transformOrigin: '50% 50%', scrollTrigger: { trigger: q('.sn-tile')[0], start: 'top 75%', once: true } });
      return offH;
    });
    mm.add(Q.reduce, () => fadeFallback(root.current));
    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} className="lp-section dusk sn" id="soon" aria-labelledby="soon-title">
      <div className="lp-container sn-grid">
        <div className="sn-copy">
          <span className="sn-pill sn-fade" data-reveal><Bot size={16} aria-hidden="true" /> Coming soon</span>
          <h2 id="soon-title" className="lp-h2 sn-h2" data-reveal>Next: an AI agent that runs the call.</h2>
          <p className="sn-body sn-fade" data-reveal>We're working on agents that present your deck in a voice you choose, answer questions from your material, take the pricing vote and book the next meeting. They say up front that they're an AI, and anything they can't handle goes back to your team.</p>
          <p className="sn-small sn-fade" data-reveal>No date yet.</p>
        </div>
        <figure className="sn-figure sn-fade" data-reveal>
          <span className="dusk-horizon sn-glow" aria-hidden="true" />
          <div ref={tileRef} className="sn-tile glass glass--dusk" aria-hidden="true">
            {/* the real walkthrough call, silent: what the agent will run on its own */}
            <video ref={vidRef} className="sn-video" poster="/landing/poster-dark-wide.webp" muted loop playsInline preload="none">
              <source src="/landing/call-dark-wide.webm" type="video/webm" />
              <source src="/landing/call-dark-wide.mp4" type="video/mp4" />
            </video>
            <span className="sn-chip">
              <RingMark size={26} />
              <span className="sn-ai">AI</span>
              <span className="sn-name">Bell agent for Acme</span>
              <span className="sn-wave"><i /><i /><i /><i /><i /></span>
            </span>
          </div>
          <figcaption className="sn-label">Concept. The call shown is a real Bell Live walkthrough, muted.</figcaption>
        </figure>
      </div>
    </section>
  );
}

export function Closing({ signedIn }) {
  const root = useRef(null);
  const markRef = useRef(null);
  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    const line = q('.cl')[0];
    const fits = () => {
      root.current.classList.remove('is-stacked');
      const ok = line.scrollWidth <= line.parentElement.clientWidth;
      if (!ok) root.current.classList.add('is-stacked');
      return ok;
    };
    mm.add(Q.desk, () => {
      if (!fits()) return stacked();
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current, start: 'top top', end: '+=100%', pin: true, scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: (s) => { if (s.progress > 0.98) ringBell(markRef.current, 'close'); },
        },
      });
      tl.fromTo(q('.cl-1'), { x: '-9vw', y: '-1.1em' }, { x: 0, y: 0, ease: 'none', duration: 0.8 }, 0)
        .fromTo(q('.cl-3'), { x: '9vw', y: '1.1em' }, { x: 0, y: 0, ease: 'none', duration: 0.8 }, 0)
        .fromTo(q('.cl-after'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, ease: 'none', duration: 0.2, stagger: 0.02 }, 0.8);
      return undefined;
    });
    function stacked() {
      gsap.fromTo(q('.cl-1'), { yPercent: -40, opacity: 0.3 }, { yPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: line, start: 'top 80%', end: 'center 50%', scrub: true } });
      gsap.fromTo(q('.cl-2'), { opacity: 0.3 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: line, start: 'top 80%', end: 'center 50%', scrub: true } });
      gsap.fromTo(q('.cl-3'), { yPercent: 40, opacity: 0.3 }, { yPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: line, start: 'top 80%', end: 'center 50%', scrub: true, onLeave: () => ringBell(markRef.current, 'close') } });
      gsap.from(q('.cl-after'), { autoAlpha: 0, y: 12, duration: 0.5, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: q('.cl-after')[0], start: 'top 90%', once: true } });
      return () => root.current?.classList.remove('is-stacked');
    }
    mm.add(Q.phone, () => stacked());
    mm.add(Q.reduce, () => fadeFallback(root.current));
    return () => mm.revert();
  }, { scope: root });

  return (
    <section ref={root} className="dusk cl-sec" id="start" aria-labelledby="start-title">
      <span className="dusk-horizon is-static" aria-hidden="true" />
      <div className="lp-container cl-inner">
        <RingMark ref={markRef} size={56} className="cl-mark" />
        <h2 id="start-title" className="cl">
          <span className="cl-1">Present it.</span>{' '}
          <span className="cl-2">They vote.</span>{' '}
          <span className="cl-3 cl-grad">They book.</span>
        </h2>
        <p className="cl-lead cl-after" data-reveal>Start with one prospect and one deck.</p>
        <div className="cl-btns cl-after" data-reveal>
          <StartLink signedIn={signedIn} className="lp-btn lp-btn--light lp-btn--lg" magnet />
          {!signedIn && <SignInLink className="lp-btn lp-btn--dusk lp-btn--lg" />}
        </div>
        <p className="cl-micro cl-after" data-reveal>Guests join from a link in their browser. Nothing to install.</p>
      </div>
    </section>
  );
}

export function Footer({ signedIn }) {
  const root = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(root.current.querySelector('.ft-mark'), { yPercent: 40, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom bottom', scrub: true } });
    });
    return () => mm.revert();
  }, { scope: root });
  const go = (e, hash) => {
    e.preventDefault();
    document.querySelector(hash)?.scrollIntoView({ behavior: window.matchMedia(Q.reduce).matches ? 'auto' : 'smooth' });
  };
  return (
    <footer ref={root} className="lp-footer dusk">
      <div className="lp-container">
        <div className="ft-row">
          <a href="#top" className="lp-brand ft-brand" onClick={(e) => go(e, '#top')} aria-label="Bell Live, back to top"
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') ringHover(e.currentTarget); }}>
            <RingMark size={28} />
            <span className="lp-brand-name">Bell Live</span>
          </a>
          <ul className="ft-links">
            <li><a className="lp-btn lp-btn--dusk-text" href="#how" onClick={(e) => go(e, '#how')}>How it works</a></li>
            <li><a className="lp-btn lp-btn--dusk-text" href="#results" onClick={(e) => go(e, '#results')}>Results</a></li>
            {!signedIn && <li><SignInLink className="lp-btn lp-btn--dusk-text" /></li>}
          </ul>
          <StartLink signedIn={signedIn} className="lp-btn lp-btn--light ft-cta" />
        </div>
        <p className="ft-copy">© 2026 Bell Live</p>
      </div>
      <p className="ft-mark" aria-hidden="true">Bell Live</p>
    </footer>
  );
}
