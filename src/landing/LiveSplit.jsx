// Live, not shared: the same slide as a screen share would show it (a labelled
// illustration) and as Bell draws it, live in the page. A scroll wipe turns
// the frame crisp, then the statement inks in word by word. The divider is a
// handle: drag it (or use the arrow keys) to compare the two yourself.
import React, { Suspense, lazy, useRef } from 'react';
import { ChevronsLeftRight, Info } from 'lucide-react';
import { slideProps } from './exampleDeck';
import { useNearMount, useInView } from './useInView';
import { gsap, ScrollTrigger, SplitText, Q, useGSAP, fadeFallback, revealUp, hoverType } from './anim';

const LiveSlide = lazy(() => import('./LiveSlide'));
const ORBIT = slideProps('o');

export default function LiveSplit() {
  const root = useRef(null);
  const frameRef = useRef(null);
  const mounted = useNearMount(frameRef, { near: '100% 0px', far: '200% 0px' });
  const visible = useInView(frameRef, { threshold: 0.1 });

  // dragging the divider: the visitor takes over from the scroll wipe
  const split = useRef({ on: false, taken: false, p: 0 });
  const setSplit = (p) => {
    const frame = frameRef.current;
    if (!frame) return;
    const v = Math.min(1, Math.max(0, p));
    split.current.p = v;
    const r = parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 22;
    gsap.set(frame.querySelector('.lsp-live'), { clipPath: `inset(0% 0% 0% ${v * 100}% round ${r}px)` });
    gsap.set(frame.querySelector('.lsp-divider'), { left: 0, x: v * frame.offsetWidth, autoAlpha: 1 });
    gsap.set(frame.querySelector('.lsp-label--share'), { autoAlpha: v > 0.22 ? 1 : 0 });
    gsap.set(frame.querySelector('.lsp-label--live'), { autoAlpha: v < 0.8 ? 1 : 0 });
    frame.querySelector('.lsp-divider')?.setAttribute('aria-valuenow', String(Math.round((1 - v) * 100)));
  };
  const take = () => {
    if (split.current.taken) return;
    split.current.taken = true;
    // the scroll wipe lets go, leaving everything where it is
    ScrollTrigger.getAll().forEach((st) => { if (st.trigger === frameRef.current && st.animation) st.kill(false, true); });
  };
  const fromEvent = (e) => {
    const r = frameRef.current.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  };
  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    take();
    split.current.on = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setSplit(fromEvent(e));
  };
  const onMove = (e) => { if (split.current.on) setSplit(fromEvent(e)); };
  const onUp = () => { split.current.on = false; };
  const onKey = (e) => {
    const d = e.key === 'ArrowLeft' ? -0.05 : e.key === 'ArrowRight' ? 0.05 : 0;
    if (!d) return;
    e.preventDefault();
    if (!split.current.taken) {
      // start from where the wipe has it
      const frame = frameRef.current;
      const x = Number(gsap.getProperty(frame.querySelector('.lsp-divider'), 'x')) || 0;
      split.current.p = frame.offsetWidth ? x / frame.offsetWidth : 0;
      take();
    }
    setSplit(split.current.p + d);
  };

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    const frame = frameRef.current;
    const live = q('.lsp-live');
    const divider = q('.lsp-divider');
    const shareLabel = q('.lsp-label--share');

    const offType = hoverType(q('.lsp-statement')[0]);
    const statement = (start, end) => SplitText.create(q('.lsp-statement'), {
      type: 'words,chars', charsClass: 'ht-c', aria: 'auto',
      onSplit: (self) => gsap.fromTo(self.words, { opacity: 0.22 }, { opacity: 1, ease: 'none', stagger: 0.1, scrollTrigger: { trigger: q('.lsp-statement')[0], start, end, scrub: true } }),
    });

    mm.add(Q.desk, () => {
      revealUp(root.current);
      const tl = gsap.timeline({ scrollTrigger: { trigger: frame, start: 'top 70%', end: 'center 40%', scrub: 0.5, invalidateOnRefresh: true } });
      tl.fromTo(live, { clipPath: 'inset(0% 0% 0% 100% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', duration: 1 }, 0)
        .fromTo(divider, { x: () => frame.offsetWidth }, { x: 0, ease: 'none', duration: 1 }, 0)
        .to(shareLabel, { autoAlpha: 0, ease: 'none', duration: 0.3 }, 0.7);
      statement('top 80%', 'bottom 50%');
    });
    mm.add(Q.phone, () => {
      revealUp(root.current);
      const tl = gsap.timeline({ scrollTrigger: { trigger: frame, start: 'top 75%', once: true } });
      tl.fromTo(live, { clipPath: 'inset(0% 0% 0% 100% round 22px)' }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', duration: 1.2, ease: 'power2.inOut' }, 0)
        .fromTo(divider, { x: () => frame.offsetWidth }, { x: 0, duration: 1.2, ease: 'power2.inOut' }, 0)
        .to(shareLabel, { autoAlpha: 0, duration: 0.36 }, 0.84);
      statement('top 85%', 'bottom 60%');
    });
    mm.add(Q.reduce, () => fadeFallback(root.current));
    return () => { offType(); mm.revert(); };
  }, { scope: root });

  return (
    <section ref={root} className="lp-section lsp" id="live" aria-labelledby="live-title">
      <div className="lp-container">
        <div className="lsp-head">
          <h2 id="live-title" className="lp-h2" data-reveal>In the call, your slides aren't video.</h2>
          <p className="lp-lead lsp-lead" data-reveal>Screen sharing sends a compressed recording of your screen, so small text goes soft and motion can stutter. Bell sends the deck itself. Every guest's screen draws each slide at full sharpness, animations included.</p>
        </div>
        <div ref={frameRef} className="lsp-frame" role="group" aria-label="A slide titled Everything in one call: a screen share of it on the left, Bell drawing it live on the right"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <img className="lsp-shared" src="/landing/slide-orbit-shared.webp" width="1280" height="800" alt="" loading="lazy" decoding="async" />
          <div className="lsp-live">
            <img className="lsp-still" src="/landing/slide-orbit.webp" width="1280" height="800" alt="" loading="lazy" decoding="async" />
            {mounted && (
              <Suspense fallback={null}>
                <div className="lsp-player">
                  <LiveSlide inputProps={ORBIT} mode={visible ? 'play' : 'pause'} playKey={visible ? 1 : 0} onReady={() => ScrollTrigger.refresh()} />
                </div>
              </Suspense>
            )}
          </div>
          <span className="lsp-divider" role="slider" tabIndex={0} aria-label="Compare: drag to show more of the screen share or of Bell" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} onKeyDown={onKey}>
            <span className="lsp-grip glass glass--chip" aria-hidden="true"><ChevronsLeftRight size={16} /></span>
          </span>
          <span className="lsp-label lsp-label--share glass glass--chip" aria-hidden="true">Screen share (illustration)</span>
          <span className="lsp-label lsp-label--live glass glass--chip" aria-hidden="true">Bell, drawn live</span>
        </div>
        <div className="lsp-foot">
          <p className="lp-caption lsp-caption" data-reveal><Info size={14} aria-hidden="true" /> The slide on the right is running live on this page, in the same player Bell uses in the call.</p>
          <p className="lsp-statement">No screen share. No blur. No lag. The deck renders <em>live</em> on every screen.</p>
        </div>
      </div>
    </section>
  );
}
