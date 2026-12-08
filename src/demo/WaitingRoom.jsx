// The host's waiting room: shown in the call while nobody else has joined yet.
// Their own deck plays as a looping preview (each cue animates live, then
// slides over to the next), short lines built from the deck rotate beside it
// to settle the nerves, and the two things a host needs right now (the guest
// link and Start presenting) sit one tap away. When the first guest arrives
// it plays a short "<Name> joined" moment, then hands the screen back.
//
// Purely presentational: no LiveKit hooks, so a harness can render it alone.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Link2, Loader2, Presentation, Sparkles, UserCheck, X } from 'lucide-react';
import { SplitText } from 'gsap/SplitText';
import { SlidePlayer, SlideThumb } from '../slides/SlidePlayer';
import { DUR, EASE, gsap, reduced, useGSAP } from './motion';
import './demo.css';
import './waiting-room.css';

gsap.registerPlugin(SplitText);

const SLIDE_S = 5.6; // each cue animates (3s) and then rests a moment before the next
const LINE_HOLD = 3.6; // seconds a motivational line stays fully on screen
const LINE_HOLD_REDUCED = 5.5;

const clip = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

// The strongest moment in the deck: a stat cue first (the number sells), then a pricing cue.
function strongestMoment(cues) {
  const stat = cues.find((c) => c?.stat && Number.isFinite(c.stat.value));
  if (stat) {
    const { prefix = '', value, suffix = '', label = '' } = stat.stat;
    const figure = `${prefix}${Number(value).toLocaleString()}${suffix}`;
    return clip(label ? `${figure} ${label}` : stat.title ? `${figure}, ${stat.title}` : figure, 46);
  }
  const pricing = cues.find((c) => /pric|invest|plan|cost|package|offer/i.test(`${c?.eyebrow || ''} ${c?.title || ''}`));
  return pricing?.title ? clip(pricing.title, 46) : '';
}

function waitingLines({ cues = [], guestName }) {
  const first = cues[0]?.title ? clip(cues[0].title, 48) : '';
  const strong = strongestMoment(cues);
  return [
    `Waiting for ${guestName || 'your guests'}`,
    'You know this deck.',
    first && `Open with: ${first}`,
    strong && `Your strongest moment: ${strong}`,
    'Breathe. Smile. Ask the first question.',
  ].filter(Boolean);
}

// Measures a box so the reduced-motion still frame can fit it.
function useBox(ref) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

export default function WaitingRoom({
  cues = [], mode, theme, collab, guestName, title,
  onCopyLink, linkState = '', onStart, onHide, joinedName = null, onExited, style,
}) {
  const rootRef = useRef(null);
  const lineRef = useRef(null);
  const screenRef = useRef(null);
  const linkRef = useRef(null);
  const fillTween = useRef(null);
  const [calm] = useState(() => reduced());
  const total = cues.length;

  // ----- slides: which cue plays, and the one sliding out under it -----
  // every cue shown gets a number `n`; the outgoing layer keeps its number so
  // its player is not remounted (and restarted) while it slides away
  const [slide, setSlide] = useState({ i: 0, n: 0, from: null, fromN: null, dir: 1 });
  const [paused, setPaused] = useState(false);
  const step = (st, i, dir) => ({ i, n: st.n + 1, from: st.i, fromN: st.n, dir });
  const goTo = (i, dir = 1) => setSlide((st) => (i === st.i ? st : step(st, i, dir)));
  const advance = () => setSlide((st) => (total > 1 ? step(st, (st.i + 1) % total, 1) : st));

  // ----- lines: rotate through short, warm prompts built from the deck -----
  const lines = useMemo(() => waitingLines({ cues, guestName }), [cues, guestName]);
  const [li, setLi] = useState(0);
  const line = lines[li % lines.length] || '';

  const box = useBox(screenRef);
  const joined = Boolean(joinedName);

  // arrival: the card rises, then its pieces settle in turn
  useGSAP(() => {
    if (calm) {
      gsap.fromTo(rootRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: DUR.sm, ease: 'power1.out', clearProps: 'opacity,visibility' });
      return;
    }
    const q = gsap.utils.selector(rootRef);
    const tl = gsap.timeline({ delay: 0.15 });
    tl.fromTo(q('.wr-card'), { autoAlpha: 0, y: 26, scale: 0.975 }, { autoAlpha: 1, y: 0, scale: 1, duration: DUR.lg, ease: EASE.out, clearProps: 'transform,opacity,visibility' });
    tl.fromTo(q('.wr-head > *, .wr-eyebrow, .wr-meta, .wr-actions > *'), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.05, clearProps: 'transform,opacity,visibility' }, 0.15);
    tl.fromTo(q('.wr-stage'), { autoAlpha: 0, y: 18, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: DUR.lg, ease: EASE.out, clearProps: 'transform,opacity,visibility' }, 0.2);
    tl.fromTo(q('.wr-dots button'), { autoAlpha: 0, scale: 0.5 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: EASE.spring, stagger: 0.04, clearProps: 'transform,opacity,visibility' }, 0.45);
  }, { scope: rootRef });

  // a new cue: it slides in from the side of travel while the last one slides away
  useGSAP((_, contextSafe) => {
    if (slide.from === null) return;
    const q = gsap.utils.selector(rootRef);
    const clear = contextSafe(() => setSlide((st) => (st.n === slide.n ? { ...st, from: null } : st)));
    if (calm) {
      gsap.fromTo(q('.wr-slide.in'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'power1.inOut', clearProps: 'opacity,visibility' });
      gsap.to(q('.wr-slide.out'), { autoAlpha: 0, duration: 0.6, ease: 'power1.inOut', onComplete: clear });
      return;
    }
    gsap.fromTo(q('.wr-slide.in'), { xPercent: 9 * slide.dir, scale: 0.94, autoAlpha: 0 },
      { xPercent: 0, scale: 1, autoAlpha: 1, duration: 0.9, ease: EASE.out, clearProps: 'transform,opacity,visibility' });
    gsap.to(q('.wr-slide.out'), { xPercent: -9 * slide.dir, scale: 0.94, autoAlpha: 0, duration: 0.7, ease: EASE.inOut, onComplete: clear });
    gsap.fromTo(q('.wr-dots button.on'), { scale: 0.7 }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)', clearProps: 'transform' });
    gsap.fromTo(q('.wr-caption > *'), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.05, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [slide.n], scope: rootRef, revertOnUpdate: true });

  // the playing cue's pill fills over its time on screen, then the next cue takes over
  useGSAP((_, contextSafe) => {
    if (total < 2 || joined) return;
    const next = contextSafe(advance);
    const fill = rootRef.current?.querySelector('.wr-dots button.on .wr-fill');
    fillTween.current = calm || !fill
      ? gsap.delayedCall(SLIDE_S, next)
      : gsap.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: SLIDE_S, ease: 'none', onComplete: next });
    if (paused) fillTween.current.pause();
  }, { dependencies: [slide.n, total, joined], scope: rootRef, revertOnUpdate: true });

  // hovering the preview (or focusing a pill) holds the current cue
  useEffect(() => {
    const t = fillTween.current;
    if (!t) return;
    if (paused) t.pause(); else t.resume();
  }, [paused]);

  // the line: chars rise out of a mask word by word, hold, then lift away and the next line follows
  useGSAP((_, contextSafe) => {
    const el = lineRef.current;
    if (!el) return;
    el.textContent = line;
    const nextLine = contextSafe(() => setLi((k) => (lines.length > 1 ? (k + 1) % lines.length : k)));
    if (joined) return;
    if (calm) {
      gsap.timeline({ onComplete: lines.length > 1 ? nextLine : undefined })
        .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'power1.out' })
        .to(el, { autoAlpha: 0, duration: 0.5, ease: 'power1.in' }, `+=${LINE_HOLD_REDUCED}`);
      return;
    }
    const split = SplitText.create(el, { type: 'words,chars', mask: 'words', aria: 'auto' });
    const tl = gsap.timeline({ onComplete: lines.length > 1 ? nextLine : undefined });
    tl.from(split.chars, { yPercent: 110, rotation: 6, autoAlpha: 0, duration: 0.75, ease: EASE.out, stagger: { each: 0.016, from: 'start' } });
    if (lines.length > 1) {
      tl.to(split.chars, { yPercent: -105, autoAlpha: 0, duration: 0.42, ease: 'power3.in', stagger: { each: 0.008, from: 'start' } }, `+=${LINE_HOLD}`);
    }
  }, { dependencies: [li, line, lines.length, joined], scope: rootRef, revertOnUpdate: true });

  // "Guest link copied": the check springs in
  const copied = linkState === 'copied';
  useGSAP(() => {
    const icon = linkRef.current?.querySelector('svg');
    if (!copied || !icon || calm) return;
    gsap.fromTo(icon, { scale: 0.3, rotation: -25 }, { scale: 1, rotation: 0, duration: 0.55, ease: 'back.out(2.6)', clearProps: 'transform' });
  }, { dependencies: [copied], scope: rootRef, revertOnUpdate: true });

  // the first guest arrives: the card dims, "<Name> joined" pops, then everything lifts away
  useGSAP((_, contextSafe) => {
    if (!joined) return;
    const q = gsap.utils.selector(rootRef);
    const done = contextSafe(() => onExited?.());
    if (calm) {
      gsap.timeline({ onComplete: done })
        .to(q('.wr-card'), { autoAlpha: 0.2, duration: 0.3 })
        .fromTo(q('.wr-joined-pill'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, '<')
        .to(rootRef.current, { autoAlpha: 0, duration: 0.4 }, '+=1.4');
      return;
    }
    const tl = gsap.timeline({ onComplete: done });
    tl.to(q('.wr-card'), { autoAlpha: 0.18, scale: 0.97, duration: 0.5, ease: EASE.soft });
    tl.fromTo(q('.wr-joined-pill'), { autoAlpha: 0, scale: 0.6, y: 14 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.7, ease: 'back.out(1.8)' }, 0.1);
    tl.fromTo(q('.wr-joined-icon'), { scale: 0.2, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.7, ease: 'back.out(2.6)' }, 0.25);
    tl.fromTo(q('.wr-joined-ring'), { scale: 0.6, autoAlpha: 0.7 }, { scale: 2.2, autoAlpha: 0, duration: 1.1, ease: 'power2.out' }, 0.3);
    tl.to(rootRef.current, { autoAlpha: 0, y: -14, scale: 0.98, duration: 0.55, ease: 'power2.in' }, '+=0.9');
  }, { dependencies: [joined], scope: rootRef, revertOnUpdate: true });

  // Start and Hide: a quick lift away, then hand over
  const { contextSafe } = useGSAP({ scope: rootRef });
  const leave = contextSafe((then) => {
    if (calm || joined) { then?.(); return; }
    gsap.to(rootRef.current, { autoAlpha: 0, y: -10, scale: 0.985, duration: 0.3, ease: 'power2.in', onComplete: () => then?.() });
  });

  const si = Math.min(slide.i, Math.max(0, total - 1));
  const slideProps = (i) => ({ cue: cues[i], mode, theme, collab, index: i, total });
  const fit = box.w && box.h ? Math.floor(Math.min(box.w, (box.h * 16) / 9)) : 0;
  const renderSlide = (i, n, cls) => (cues[i] ? (
    <div key={`layer-${n}`} className={`wr-slide ${cls}`} aria-hidden={cls === 'out' ? 'true' : undefined}>
      {calm
        ? fit > 0 && <div className="wr-still"><SlideThumb inputProps={slideProps(i)} width={fit} /></div>
        : <SlidePlayer playKey={`wr-${n}-${cues[i].id}-${mode}`} inputProps={slideProps(i)} />}
    </div>
  ) : null);

  const current = cues[si];
  const busy = linkState === 'busy';
  const linkError = linkState && !['busy', 'copied'].includes(linkState) ? linkState : '';

  return (
    <section className={`wr ${joined ? 'is-joined' : ''}`} ref={rootRef} style={style} aria-label="Waiting room, only you can see this">
      <div className="wr-card">
        {/* phones: the room drags the card by this pill or the bare header; double tap puts it back */}
        <div className="wr-grab" aria-hidden="true" title="Drag to move, double tap to reset"><span /></div>
        <header className="wr-head">
          <span className="wr-status" role="status"><span className="wr-pulse" aria-hidden="true" />Waiting for guests</span>
          <span className="wr-private"><Sparkles size={13} aria-hidden="true" /> Only you can see this</span>
          <button type="button" className="wr-hide" onClick={() => leave(onHide)} aria-label="Hide the waiting room"><X size={16} /></button>
        </header>

        <div className="wr-body">
          <div className="wr-copy">
            <span className="wr-eyebrow">While you wait</span>
            <p className="wr-line" ref={lineRef} />
            <p className="wr-meta">{title ? <><strong>{title}</strong><span className="wr-sep" aria-hidden="true" /></> : null}{total} {total === 1 ? 'cue' : 'cues'} ready</p>
            <div className="wr-actions">
              <button type="button" ref={linkRef} className="wr-btn" onClick={onCopyLink} disabled={busy}>
                {busy ? <Loader2 size={16} className="wr-spin" /> : copied ? <Check size={16} /> : <Link2 size={16} />}
                {copied ? 'Guest link copied' : 'Copy guest link'}
              </button>
              <button type="button" className="wr-btn primary" onClick={() => leave(onStart)} disabled={!total}>
                <Presentation size={16} /> Start presenting
              </button>
            </div>
            {linkError && <p className="wr-error" role="alert">{linkError}</p>}
          </div>

          {total > 0 && (
            <div className="wr-preview" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
              <div className="wr-stage" ref={screenRef}>
                {slide.from !== null && renderSlide(slide.from, slide.fromN, 'out')}
                {renderSlide(si, slide.n, 'in')}
                <span className="wr-badge" aria-hidden="true"><span className="wr-pulse small" />Preview</span>
              </div>
              <div className="wr-under">
                <p className="wr-caption" aria-live="off">
                  <span>Cue {si + 1} of {total}</span>
                  <strong title={current?.title}>{current?.title || 'Untitled cue'}</strong>
                </p>
                {total > 1 && (
                  <div className="wr-dots" role="group" aria-label="Preview a cue" onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
                    {cues.map((c, i) => (
                      <button type="button" key={c.id || i} className={i === si ? 'on' : i < si ? 'done' : ''} aria-label={`Preview cue ${i + 1}: ${c.title || 'Untitled'}`}
                        aria-current={i === si ? 'true' : undefined} onClick={() => goTo(i, i < si ? -1 : 1)}>
                        <span className="wr-fill" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {joined && (
        <div className="wr-joined" role="status">
          <div className="wr-joined-pill">
            <span className="wr-joined-icon"><span className="wr-joined-ring" /><UserCheck size={22} /></span>
            <span className="wr-joined-text"><strong>{joinedName}</strong> joined</span>
          </div>
        </div>
      )}
    </section>
  );
}
