// The full tour: the Bell Live promo, first thing in the dusk band. Nothing
// loads until the visitor presses play; it then plays with sound and the
// browser's own controls. The wide cut on a desktop, the phone cut below 600px.
import React, { useRef, useState } from 'react';
import { Clapperboard, Play } from 'lucide-react';
import { useMedia } from './useInView';
import { gsap, ScrollTrigger, SplitText, Q, useGSAP, hoverType, fadeFallback } from './anim';

const CUTS = {
  wide: { src: '/landing/promo-wide.mp4', poster: '/landing/promo-wide.webp', length: '1:45' },
  tall: { src: '/landing/promo-tall.mp4', poster: '/landing/promo-tall.webp', length: '1:41' },
};

export default function Tour() {
  const root = useRef(null);
  const video = useRef(null);
  const wide = useMedia('(min-width: 600px)');
  const [started, setStarted] = useState(false);
  const cut = wide ? CUTS.wide : CUTS.tall;

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    // the nav reads dark glass from here to the end of the page
    const nav = document.querySelector('.lp-nav');
    if (nav) ScrollTrigger.create({ trigger: root.current, start: 'top 64px', end: () => ScrollTrigger.maxScroll(window) + 10, refreshPriority: -1, toggleClass: { targets: nav, className: 'is-dusk' } });
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const offH = hoverType(q('.tr-h2')[0]);
      SplitText.create(q('.tr-h2')[0], { type: 'lines,chars', charsClass: 'ht-c', mask: 'lines', autoSplit: true, aria: 'auto', onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 0.9, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: q('.tr-h2')[0], start: 'top 80%', once: true } }) });
      gsap.from(q('.tr-fade'), { autoAlpha: 0, y: 12, duration: 0.5, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: root.current, start: 'top 75%', once: true } });
      return offH;
    });
    mm.add(Q.reduce, () => fadeFallback(root.current));
    return () => mm.revert();
  }, { scope: root });

  // the same tap that shows the controls starts it, so it may play with sound
  const play = () => {
    setStarted(true);
    const v = video.current;
    if (!v) return;
    v.muted = false;
    v.play()?.catch(() => {});
  };

  return (
    <section ref={root} className="lp-section dusk tr" id="tour" aria-labelledby="tour-title">
      <div className="lp-container tr-inner">
        <span className="sn-pill tr-fade" data-reveal><Clapperboard size={16} aria-hidden="true" /> The full tour</span>
        <h2 id="tour-title" className="lp-h2 sn-h2 tr-h2" data-reveal>From blank deck to booked call.</h2>
        <p className="tr-body tr-fade" data-reveal>Bella walks through all of it in under two minutes: build the deck, send the guest link, present it live, take the vote and book the next meeting.</p>
        <figure className="tr-figure tr-fade" data-reveal>
          <span className="tr-glow" aria-hidden="true" />
          <div className="tr-frame">
            <video ref={video} key={cut.src} className="tr-video" src={cut.src} poster={cut.poster} preload="none" playsInline controls={started}
              aria-label="The Bell Live tour, narrated by Bella: building a deck, sending the guest link, presenting live, the guest voting and booking, then Results." />
            {!started && (
              <button type="button" className="tr-play" onClick={play}>
                <Play size={18} aria-hidden="true" /> Play the tour, {cut.length}
              </button>
            )}
          </div>
        </figure>
      </div>
    </section>
  );
}
