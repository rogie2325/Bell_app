// Voice cues: the line is spoken word by word under a live waveform, the cue
// phrase is heard and lights, and the slide moves from the flow slide to the
// Plans slide. It loops while on screen, with a Play again button. Under
// reduced motion it shows the end state.
import React, { Suspense, lazy, useRef, useState } from 'react';
import { Check, Mic, RotateCcw } from 'lucide-react';
import { slideProps } from './exampleDeck';
import { useInView, useNearMount } from './useInView';
import { gsap, ScrollTrigger, SplitText, Q, useGSAP, fadeFallback, revealUp, reduced } from './anim';

const LiveSlide = lazy(() => import('./LiveSlide'));
const FLOW = slideProps('f');
const PLANS = slideProps('p');

export default function VoiceDemo() {
  const root = useRef(null);
  const frameRef = useRef(null);
  const tlRef = useRef(null);
  const [cue, setCue] = useState(() => (reduced() ? 'p' : 'f'));
  const [announce, setAnnounce] = useState('');
  const [rm, setRm] = useState(() => reduced());
  const mounted = useNearMount(frameRef, { near: '100% 0px', far: '200% 0px' });
  const visible = useInView(frameRef, { threshold: 0.1 });

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      setRm(false);
      revealUp(root.current.querySelector('.vc-copy'));
      const split = SplitText.create(q('.vc-text')[0], { type: 'words', aria: 'none', wordsClass: 'vc-word', tag: 'span' });
      const css = getComputedStyle(root.current);
      const ink = getComputedStyle(q('.vc-line')[0]).color;
      const violet = css.getPropertyValue('--lp-violet').trim() || '#7c3aed';
      const words = split.words;
      const phrase = q('.vc-phrase')[0];
      const phraseWords = phrase ? words.filter((w) => phrase.contains(w)) : [];
      const lastPhrase = phraseWords[phraseWords.length - 1];
      const step = 0.2;
      const bars = q('.vc-wbar');
      // every loop: Bella's mic listens, the words are spoken one by one under a
      // live waveform, the cue phrase is heard, and the slide moves on its own
      const tl = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 2.6 });
      tl.call(() => { setCue('f'); setAnnounce(''); }, null, 0)
        .set(words, { opacity: 0.28, y: 0, clearProps: 'color' }, 0)
        .set(q('.vc-hl'), { opacity: 0, scaleX: 0 }, 0)
        .set(q('.vc-toast'), { autoAlpha: 0, y: 8 }, 0)
        .set(q('.vc-heard'), { autoAlpha: 0, x: 8 }, 0)
        .set(q('.vc-pulse'), { opacity: 0, scale: 1 }, 0)
        .set(q('.vc-old'), { autoAlpha: 1 }, 0)
        .set(bars, { scaleY: 0.12 }, 0);
      const t0 = 0.35;
      words.forEach((w, i) => {
        tl.to(w, { opacity: 1, duration: 0.14, ease: 'none' }, t0 + i * step)
          .fromTo(w, { y: 5, color: violet }, { y: 0, color: ink, duration: 0.3, ease: 'power2.out' }, t0 + i * step);
      });
      const landAt = t0 + words.indexOf(lastPhrase) * step + 0.16;
      const endAt = t0 + (words.length - 1) * step + 0.16;
      // the waveform: each bar keeps its own height pattern while she speaks
      bars.forEach((bar, i) => {
        const h = 0.3 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6 + 1));
        tl.to(bar, { scaleY: h, duration: 0.16 + (i % 4) * 0.03, yoyo: true, repeat: Math.max(3, Math.round((endAt - t0) / 0.2)), ease: 'sine.inOut' }, t0 + (i % 6) * 0.03);
      });
      tl.to(bars, { scaleY: 0.12, duration: 0.3, ease: 'power2.out', overwrite: 'auto' }, endAt + 0.15)
        .fromTo(q('.vc-mic-ring'), { scale: 1, opacity: 0.6 }, { scale: 1.9, opacity: 0, duration: 0.9, repeat: Math.max(1, Math.floor((endAt - t0) / 0.9)), ease: 'power2.out' }, t0)
        .fromTo(q('.vc-bar'), { scaleY: 0.3 }, { scaleY: 1, duration: 0.35, yoyo: true, repeat: Math.max(1, Math.floor((endAt - t0) / 0.35)), stagger: 0.08, ease: 'sine.inOut', transformOrigin: '50% 100%' }, t0)
        .set(q('.vc-bar'), { scaleY: 0.3 }, endAt + 0.3)
        // the phrase is heard: it lights, the frame answers, the slide moves
        .to(q('.vc-hl'), { opacity: 1, scaleX: 1, duration: 0.3, ease: 'power3.out' }, landAt)
        .to(phraseWords, { color: violet, duration: 0.2, overwrite: 'auto' }, landAt + 0.16)
        .to(q('.vc-heard'), { autoAlpha: 1, x: 0, duration: 0.3, ease: 'back.out(2)' }, landAt + 0.05)
        .fromTo(q('.vc-cue strong'), { scale: 1 }, { scale: 1.12, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' }, landAt)
        .fromTo(q('.vc-pulse'), { opacity: 0.9, scale: 1 }, { opacity: 0, scale: 1.035, duration: 0.8, ease: 'power2.out' }, landAt + 0.2)
        .call(() => setCue('p'), null, landAt + 0.3)
        .to(q('.vc-old'), { autoAlpha: 0, duration: 0.4 }, landAt + 0.3)
        .fromTo(q('.vc-frame'), { scale: 0.985 }, { scale: 1, duration: 0.5, ease: 'back.out(2.2)' }, landAt + 0.3)
        .to(q('.vc-toast'), { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out' }, landAt + 0.5)
        .call(() => setAnnounce('Moved to Plans'), null, landAt + 0.5);
      tlRef.current = tl;
      // it plays while the demo is on screen and rests when it is not
      const st = ScrollTrigger.create({ trigger: q('.vc-demo')[0], start: 'top 70%', end: 'bottom 10%', onToggle: (self) => { if (self.isActive) tl.play(); else tl.pause(); } });
      if (st.isActive) tl.play();
      return () => { tlRef.current = null; tl.kill(); split.revert(); };
    });
    mm.add(Q.reduce, () => { setRm(true); setCue('p'); setAnnounce(''); fadeFallback(root.current); });
    return () => mm.revert();
  }, { scope: root });

  const again = () => {
    if (rm) {
      setCue((c) => {
        const next = c === 'p' ? 'f' : 'p';
        setAnnounce(next === 'p' ? 'Moved to Plans' : 'Back to How it works');
        return next;
      });
      return;
    }
    tlRef.current?.restart();
  };

  return (
    <section ref={root} className="lp-band vc" id="voice" aria-labelledby="voice-title">
      <div className="lp-container vc-grid">
        <div className="vc-copy">
          <h2 id="voice-title" className="lp-h2" data-reveal>Say the line. The slide moves.</h2>
          <p className="lp-lead" data-reveal>Give any slide a phrase. When you say it on the call, Bell moves everyone to that slide. Guests never see your phrases or your notes.</p>
          <p className="lp-caption" data-reveal>Voice cues listen through your microphone while you present. Turn them on or off from the cue panel.</p>
        </div>
        <div className="vc-demo" data-reveal>
          <div className="vc-frame-wrap">
          <div ref={frameRef} className="vc-frame" aria-hidden="true">
            <img className="vc-still vc-new" src="/landing/slide-pricing.webp" width="1280" height="800" alt="" loading="lazy" decoding="async" />
            <img className="vc-still vc-old" src="/landing/slide-flow.webp" width="1280" height="800" alt="" loading="lazy" decoding="async" style={rm && cue === 'p' ? { visibility: 'hidden' } : undefined} />
            {mounted && (
              <Suspense fallback={null}>
                <div className="vc-player">
                  <LiveSlide inputProps={cue === 'p' ? PLANS : FLOW} playKey={cue} mode={visible ? 'play' : 'pause'} />
                </div>
              </Suspense>
            )}
            <span className="vc-listen glass glass--chip">
              <Mic size={16} aria-hidden="true" /> Listening
              <span className="vc-meter" aria-hidden="true"><span className="vc-bar" /><span className="vc-bar" /><span className="vc-bar" /></span>
            </span>
            <span className="vc-toast glass glass--chip" style={rm ? { visibility: cue === 'p' ? 'visible' : 'hidden', opacity: 1 } : undefined}><Check size={16} aria-hidden="true" /> Moved to Plans</span>
          </div>
          <span className="vc-pulse" aria-hidden="true" />
          </div>
          <p className="vc-cue">Cue phrase for the Plans slide: <strong>what it costs</strong></p>
          <div className="vc-row">
            <p className="vc-line">
              <span className="vc-text">That covers how the outreach works. Now let's look at <span className="vc-phrase"><span className="vc-hl" aria-hidden="true" />what it costs.</span></span>
              <span className="vc-speak" aria-hidden="true">
                <span className="vc-mic"><span className="vc-mic-ring" /><Mic size={14} /></span>
                <span className="vc-wave">{Array.from({ length: 36 }, (_, i) => <span key={i} className="vc-wbar" />)}</span>
                <span className="vc-heard"><Check size={13} /> Cue heard</span>
              </span>
            </p>
            <button type="button" className="lp-btn lp-btn--ghost vc-again" onClick={again}>
              <RotateCcw size={16} aria-hidden="true" /> {rm ? 'Show the change' : 'Play again'}
            </button>
          </div>
          <p className="lp-sr" aria-live="polite">{announce}</p>
        </div>
      </div>
    </section>
  );
}
