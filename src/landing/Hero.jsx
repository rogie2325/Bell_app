// Hero: the tagline as a descending stair, with the real call video in a small
// 16:9 presentation frame set into the first line. On desktop the section pins
// and that frame opens into the full one as you scroll. Phones get no pin.
import React, { useRef } from 'react';
import { Play } from 'lucide-react';
import RingMark from './RingMark';
import CallVideo from './CallVideo';
import { SECONDS } from './media';
import { StartLink } from './links';
import { gsap, ScrollTrigger, Q, ringBell, useGSAP, reduced } from './anim';

// position of el inside ancestor, ignoring transforms (offset chain)
const offsetIn = (el, ancestor) => {
  let x = 0; let y = 0; let n = el;
  while (n && n !== ancestor) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
};

export default function Hero({ signedIn }) {
  const root = useRef(null);
  const markRef = useRef(null);
  const pillRef = useRef(null);
  const frameRef = useRef(null);
  const api = useRef(null);
  const heroST = useRef(null);

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    const frame = frameRef.current;

    // first scroll assigns the video source (never on load)
    // (on a tall phone or tablet the frame can already be in view on load:
    // it still waits for the first scroll before it fetches or plays)
    let scrolled = false;
    let phoneVisible = false;
    const onFirstScroll = () => {
      scrolled = true;
      api.current?.load();
      if (phoneVisible) api.current?.autoplay();
      window.removeEventListener('scroll', onFirstScroll);
    };
    window.addEventListener('scroll', onFirstScroll, { passive: true });

    // load moment: lines rise from their masks, the gradient sweeps, the bell rings
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const desk = window.matchMedia(Q.desk).matches;
      const fadeIns = [...q('.hero-lead'), ...q('.hero-btns'), ...q('.hero-micro'), desk ? frame : pillRef.current];
      const tl = gsap.timeline({ paused: true });
      tl.fromTo(q('.h1-in'), { yPercent: 110 }, { yPercent: 0, duration: 0.8, stagger: 0.09, ease: 'expo.out', immediateRender: true }, 0)
        .fromTo(q('.h1-grad'), { backgroundPosition: '100% 0' }, { backgroundPosition: '0% 0', duration: 0.9, ease: 'power2.out', immediateRender: true }, 0.35)
        .fromTo(fadeIns, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.06, immediateRender: true }, 0.3)
        .call(() => ringBell(markRef.current, 'load'), null, 0.45);
      let alive = true;
      const font = document.fonts?.load ? document.fonts.load('400 1em "Bell Serif"') : Promise.resolve();
      Promise.race([font, new Promise((r) => setTimeout(r, 300))]).catch(() => {}).then(() => { if (alive) tl.play(); });
      return () => { alive = false; };
    });

    // desktop: pin the hero and open the small frame into the full one
    mm.add(Q.desk, () => {
      const media = frame.querySelector('.vx-media');
      const geo = () => ({ f: offsetIn(frame, root.current), p: offsetIn(pillRef.current, root.current) });
      // the window in the tagline is the presentation frame in miniature (16:9,
      // its own corner radius): the whole call shows in it, then it opens up
      const r0 = () => parseFloat(getComputedStyle(pillRef.current).borderTopLeftRadius) || 12;
      const clipFrom = () => {
        const { f, p } = geo();
        const top = p.y - f.y; const left = p.x - f.x;
        const right = f.x + f.w - (p.x + p.w); const bottom = f.y + f.h - (p.y + p.h);
        return `inset(${top}px ${right}px ${bottom}px ${left}px round ${Math.round(r0())}px)`;
      };
      // at rest the media is scaled so the full frame exactly covers the window
      const S0 = () => {
        const { f, p } = geo();
        return Math.max(p.w / f.w, p.h / f.h) * 1.01;
      };
      const mediaFrom = () => {
        const { f, p } = geo();
        return { x: p.x + p.w / 2 - (f.x + f.w / 2), y: p.y + p.h / 2 - (f.y + f.h / 2) };
      };
      // the scrub keeps updating after a fast scroll past the pin, so autoplay
      // only while the frame is really on screen (an observer sees the pinned
      // geometry; a trigger inside the pinned section would not)
      let onScreen = true;
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current, start: 'top top', end: '+=110%', pin: true, scrub: 0.6, invalidateOnRefresh: true, refreshPriority: 1,
          onUpdate: (s) => { if (s.progress > 0.9 && onScreen) api.current?.autoplay(); },
        },
      });
      heroST.current = tl.scrollTrigger;
      tl.fromTo(frame, { clipPath: clipFrom }, { clipPath: 'inset(0px 0px 0px 0px round 28px)', ease: 'none', duration: 1 }, 0)
        .fromTo(media, { x: () => mediaFrom().x, y: () => mediaFrom().y, scale: S0 }, { x: 0, y: 0, scale: 1, ease: 'none', duration: 1 }, 0)
        .to(q('.h1-l1'), { yPercent: -60, autoAlpha: 0, ease: 'none', duration: 0.45 }, 0)
        // the pill's rim and play disc sit above the video, so they leave first
        .to(pillRef.current, { autoAlpha: 0, ease: 'none', duration: 0.1 }, 0)
        .to(q('.h1-l2, .h1-l3'), { yPercent: 60, autoAlpha: 0, ease: 'none', duration: 0.45 }, 0)
        .to(q('.hero-fade'), { autoAlpha: 0, ease: 'none', duration: 0.45 }, 0)
        .fromTo(q('.vx-overlay'), { autoAlpha: 0 }, { autoAlpha: 1, ease: 'none', duration: 0.15 }, 0.85);
      const io = new IntersectionObserver(([e]) => {
        onScreen = e.intersectionRatio >= 0.25;
        if (!onScreen) api.current?.pause();
        else if (tl.scrollTrigger.progress > 0.9) api.current?.autoplay();
      }, { threshold: [0, 0.25] });
      io.observe(frame);
      return () => { heroST.current = null; io.disconnect(); };
    });

    // phones: the frame is a block under the copy; it plays muted when mostly visible
    mm.add(Q.phone, () => {
      gsap.fromTo(frame, { scale: 0.94, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: frame, start: 'top 85%', once: true } });
      const io = new IntersectionObserver(([e]) => {
        phoneVisible = e.intersectionRatio >= 0.6;
        if (phoneVisible) { if (scrolled) api.current?.autoplay(); }
        else if (e.intersectionRatio < 0.2) api.current?.pause();
      }, { threshold: [0, 0.2, 0.6] });
      io.observe(frame);
      return () => { io.disconnect(); phoneVisible = false; };
    });

    // reduced motion: the video only plays on a tap, but it still pauses off screen
    mm.add(Q.reduce, () => {
      const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) api.current?.pause(); });
      io.observe(frame);
      return () => io.disconnect();
    });

    return () => { window.removeEventListener('scroll', onFirstScroll); mm.revert(); };
  }, { scope: root });

  const watch = () => {
    const st = heroST.current;
    if (st) window.scrollTo({ top: st.end, behavior: reduced() ? 'auto' : 'smooth' });
    else frameRef.current?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
    api.current?.playWithSound();
  };

  return (
    <section ref={root} className="hero" id="top" aria-labelledby="hero-title">
      <div className="lp-container hero-inner">
        <div className="hero-fade hero-mark-wrap"><RingMark ref={markRef} size={64} className="hero-mark" /></div>
        <h1 id="hero-title" className="hero-h1">
          <span className="h1-mask h1-l1"><span className="h1-in">Present it.</span><span ref={pillRef} className="h1-pill" aria-hidden="true" onClick={watch}><span className="h1-pill-play glass glass--chip"><Play aria-hidden="true" /></span></span></span>
          <span className="h1-mask h1-l2"><span className="h1-in">They vote.</span></span>
          <span className="h1-mask h1-l3"><span className="h1-in h1-grad">They book.</span></span>
        </h1>
        <div className="hero-row hero-fade">
          <p className="hero-lead">Bell builds an animated deck for one prospect and runs it live in a video call. They vote on your pricing and pick a meeting time right on the slide.</p>
          <div className="hero-cta">
            <div className="hero-btns">
              <StartLink signedIn={signedIn} className="lp-btn lp-btn--primary lp-btn--lg" magnet />
              <button type="button" className="lp-btn lp-btn--secondary" onClick={watch}>
                <span className="lp-well"><Play size={16} aria-hidden="true" /></span>
                <span className="lp-two"><span className="lp-two-a">Watch a call</span><span className="lp-two-b">{SECONDS} seconds</span></span>
              </button>
            </div>
            <p className="hero-micro">Guests join from a link in their browser. Nothing to install.</p>
          </div>
        </div>
      </div>
      <CallVideo ref={api} frameRef={frameRef} />
    </section>
  );
}
