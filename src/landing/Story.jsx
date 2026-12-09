// How a call runs: five steps in the order they happen. On desktop the stage
// is CSS sticky (no GSAP pin) and swaps per step; steps 3 to 5 run the real
// slide in one Player. Phones get a still per step.
import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AudioLines, Bell, Building2, CalendarCheck, Check, Clock, FileText, Heart, Laugh, LayoutTemplate, Link2, Mail, MessageSquare, Mic, MonitorPlay, MousePointer2, Palette, PartyPopper, Presentation, Radio, Rocket, Send, Sparkles, ThumbsUp, Wand2 } from 'lucide-react';
import { useTheme } from '../demo/theme';
import { slideProps, bookedLabel } from './exampleDeck';
import { BuildCard, LiveCard, RenderedCard, VoteCard, BookCard } from './parts';
import { useMedia, useNearMount } from './useInView';
import { gsap, ScrollTrigger, SplitText, Q, useGSAP, ringBell, fadeFallback, revealUp, reduced, hoverType } from './anim';

const LiveSlide = lazy(() => import('./LiveSlide'));

const STEPS = [
  { title: 'Build it for one person.', body: 'Pick a template. Add the prospect by hand, or import them from HubSpot or Salesforce and tap Fill with AI to research the company. Upload your PDF, PowerPoint, Word or Excel files, and Bell writes the deck. Then click anything on a slide to change it.' },
  { title: 'Go live and send the link.', body: 'Press Start demo. A rocket carries you into the room and a voice tells you you\'re live. Send the guest link by Messages, WhatsApp, Email, Gmail, Telegram or Teams.' },
  { title: 'Present it.', body: 'Your slides play on their screen as live animation, not video. Move through them yourself, or let voice cues do it.' },
  { title: 'They vote.', body: 'Put two or three plans on a pricing slide. Guests tap the one that fits, and you see each vote as it comes in.' },
  { title: 'They book.', body: 'Offer three times on the booking slide. When a guest picks one, it lights up on every screen. Votes and bookings are saved with the deck.' },
];
const num = (i) => String(i + 1).padStart(2, '0');
// What each step is made of, as icons that float up under its copy (desktop).
// Colours follow the app's reactions; positions are spread so none overlap.
const V = '#7c3aed'; const I = '#6366f1'; const C = '#0891b2'; const A = '#f59e0b'; const R = '#ef4444'; const G = '#10b981';
const FX = [
  [[LayoutTemplate, V], [Building2, C], [Sparkles, I], [FileText, A], [Palette, R], [Wand2, G]],
  [[Rocket, V], [Radio, R], [Link2, C], [MessageSquare, G], [Mail, I], [Send, A]],
  [[MonitorPlay, V], [Mic, R], [AudioLines, I], [MousePointer2, C], [Presentation, A], [Sparkles, G]],
  [[ThumbsUp, I], [Heart, R], [PartyPopper, A], [Laugh, G], [Check, V], [ThumbsUp, C]],
  [[CalendarCheck, V], [Clock, C], [Bell, A], [Check, G], [Heart, R], [CalendarCheck, I]],
];
const SPOTS = [[2, 34, 56], [19, 4, 44], [35, 40, 64], [54, 8, 48], [70, 38, 58], [86, 2, 42]]; // left %, top %, size px
function StepFx({ i }) {
  return (
    <div className="st-fx" aria-hidden="true">
      {FX[i].map(([Icon, color], j) => (
        <span key={j} className="st-fx-b" style={{ '--x': `${SPOTS[j][0]}%`, '--y': `${SPOTS[j][1]}%`, '--s': `${SPOTS[j][2]}px`, '--c': color }}><Icon aria-hidden="true" /></span>
      ))}
    </div>
  );
}
const ALT = ['Bell Studio, the prospect step, with Import from CRM and Fill with AI', 'The moment Bell goes live: You are now live', 'The example title slide inside a call', 'The example pricing slide inside a call', 'The example booking slide inside a call'];

function Cards({ i, voted, booked }) {
  if (i === 0) return <BuildCard />;
  if (i === 1) return <LiveCard />;
  if (i === 2) return <RenderedCard />;
  if (i === 3) return <VoteCard voted={voted} />;
  return <BookCard booked={booked} label={bookedLabel} />;
}

function Desktop({ navMark }) {
  const theme = useTheme();
  const root = useRef(null);
  const stageRef = useRef(null);
  const [active, setActive] = useState(0);
  const [voted, setVoted] = useState(false);
  const [booked, setBooked] = useState(false);
  const mounted = useNearMount(root, { near: '100% 0px', far: '200% 0px' });
  const first = useRef(true);
  const launchRef = useRef(null);

  // step 2 plays the real launch: the rocket leaves, the smoke clears, "You are now live"
  useEffect(() => {
    const v = launchRef.current;
    if (!v) return;
    if (active === 1) {
      try { v.currentTime = 0; } catch { /* not loaded yet */ }
      v.play()?.catch(() => {});
    } else v.pause();
  }, [active, theme]);

  // per-step moments: the vote comes in, the guest books (and the bell rings)
  useEffect(() => {
    setVoted(false); setBooked(false);
    if (reduced()) { setVoted(active === 3); setBooked(active === 4); return undefined; }
    let t;
    if (active === 3) t = setTimeout(() => setVoted(true), 1400);
    if (active === 4) t = setTimeout(() => { setBooked(true); ringBell(navMark.current, 'book'); }, 1600);
    return () => clearTimeout(t);
  }, [active, navMark]);

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    q('.st-step').forEach((step, i) => {
      ScrollTrigger.create({ trigger: step, start: 'center 75%', end: 'center -5%', onToggle: (s) => { if (s.isActive) setActive(i); } });
    });
    mm.add(Q.desk, () => {
      gsap.fromTo(q('.st-rail-fill'), { scaleY: 0 }, { scaleY: 1, ease: 'none', transformOrigin: 'top center', scrollTrigger: { trigger: q('.st-steps')[0], start: 'top 25%', end: 'bottom 75%', scrub: true } });
      const offs = q('.st-title').map((t) => hoverType(t));
      q('.st-title').forEach((t) => {
        SplitText.create(t, { type: 'lines,chars', charsClass: 'ht-c', mask: 'lines', autoSplit: true, aria: 'auto', onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 0.8, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: t, start: 'top 80%', once: true } }) });
      });
      gsap.utils.toArray(q('.st-body, .st-num')).forEach((b) => gsap.from(b, { autoAlpha: 0, y: 12, duration: 0.5, ease: 'power3.out', scrollTrigger: { trigger: b, start: 'top 85%', once: true } }));
      // each step's icons rise through the space under its copy as you scroll
      // past, each at its own pace, like reactions floating up a call
      q('.st-step').forEach((step) => {
        const bubbles = step.querySelectorAll('.st-fx-b');
        if (!bubbles.length) return;
        const tl = gsap.timeline({ scrollTrigger: { trigger: step, start: 'top 85%', end: 'bottom 15%', scrub: 0.7 } });
        bubbles.forEach((b, j) => {
          const depth = 0.7 + (j % 3) * 0.3; // near ones travel further
          const sway = (j % 2 ? 1 : -1) * (10 + (j % 3) * 8);
          tl.fromTo(b, { y: 110 * depth, x: -sway, autoAlpha: 0, scale: 0.5, rotation: -sway * 0.8 },
            { y: -30 * depth, x: sway * 0.4, autoAlpha: 1, scale: 1, rotation: 0, ease: 'power1.out', duration: 0.42 }, 0.05 + j * 0.035)
            .to(b, { y: -150 * depth, x: sway, autoAlpha: 0, scale: 0.86, rotation: sway * 0.5, ease: 'power1.in', duration: 0.36 }, 0.6 + j * 0.02);
        });
      });
      return () => offs.forEach((off) => off());
    });
    return () => mm.revert();
  }, { scope: root });

  // stage swap on step change
  useGSAP(() => {
    const q = gsap.utils.selector(stageRef);
    const layer = active < 2 ? `.st-l${active}` : '.st-lp';
    const incoming = q(layer);
    const outgoing = q('.st-layer').filter((el) => !el.matches(layer));
    const card = q(`.st-card${active}`);
    const otherCards = q('.st-card').filter((el) => !el.matches(`.st-card${active}`));
    if (first.current || reduced()) {
      const d = first.current ? 0 : 0.2;
      first.current = false;
      gsap.to(outgoing, { autoAlpha: 0, duration: d, overwrite: 'auto' });
      gsap.to(otherCards, { autoAlpha: 0, duration: d, overwrite: 'auto' });
      gsap.to(incoming, { autoAlpha: 1, scale: 1, y: 0, duration: d, overwrite: 'auto' });
      gsap.to(card, { autoAlpha: 1, y: 0, duration: d, overwrite: 'auto' });
      return;
    }
    gsap.to(outgoing, { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
    gsap.to(otherCards, { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
    if (!incoming[0] || gsap.getProperty(incoming[0], 'autoAlpha') < 1) {
      gsap.fromTo(incoming, { autoAlpha: 0, scale: 0.96, y: 24 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
    }
    gsap.fromTo(card, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.35, delay: 0.1, ease: 'power3.out', overwrite: 'auto' });
    if (active === 1) gsap.fromTo(q('.ui-pulse'), { scale: 1, autoAlpha: 0.6 }, { scale: 2.4, autoAlpha: 0, duration: 1.6, repeat: 2, ease: 'power2.out' });
  }, { dependencies: [active], scope: stageRef });

  const slideId = active === 3 ? 'p' : active === 4 ? 'b' : 't';
  const live = active === 4 ? { slot: booked ? 1 : -1 } : null;
  const props = slideProps(slideId, { call: true, live });

  return (
    <div ref={root} className="st-grid">
      <div className="st-steps">
        <div className="st-rail" aria-hidden="true">
          <span className="st-rail-fill" />
          {STEPS.map((s, i) => <span key={i} className={`st-dot${i < active ? ' is-done' : ''}${i === active ? ' is-active' : ''}`} style={{ top: `${(i / (STEPS.length - 1)) * 100}%` }} />)}
        </div>
        {STEPS.map((s, i) => (
          <article key={i} className={`st-step${i === active ? ' is-active' : ''}`}>
            <p className="st-num">{num(i)}</p>
            <h3 className="st-title">{s.title}</h3>
            <p className="st-body">{s.body}</p>
            <StepFx i={i} />
          </article>
        ))}
      </div>
      <div className="st-stage-col">
        <div ref={stageRef} className="st-stage" aria-hidden="true">
          <div className="st-screen">
          <img className="st-layer st-l0" src={`/landing/step-studio-${theme}.webp`} width="1280" height="720" alt="" loading="lazy" decoding="async" />
          <div className="st-layer st-l1">
            <img className="st-still" src={`/landing/step-launch-${theme}.webp`} width="1280" height="720" alt="" loading="lazy" decoding="async" />
            {!reduced() && <video ref={launchRef} key={theme} className="st-still st-launch" src={`/landing/step-launch-${theme}.mp4`} muted loop playsInline preload="none" />}
          </div>
          <div className="st-layer st-lp">
            <img className="st-still" src={active === 3 ? '/landing/slide-pricing-call.webp' : '/landing/slide-title.webp'} width="1280" height="800" alt="" loading="lazy" decoding="async" />
            {mounted && (
              <Suspense fallback={null}>
                <div className="st-player">
                  <LiveSlide inputProps={props} playKey={slideId} mode={active >= 2 ? 'play' : 'pause'} onReady={() => ScrollTrigger.refresh()} />
                </div>
              </Suspense>
            )}
          </div>
          </div>
          <span className="st-count">{num(active)} / 05</span>
          <div className="st-cards">
            {STEPS.map((s, i) => (
              <div key={i} className={`st-card st-card${i}`}><Cards i={i} voted={voted} booked={booked} /></div>
            ))}
          </div>
          <span className={`st-caption${active >= 2 ? ' is-on' : ''}`}>Example deck: Acme pitching Northwind Roofing.</span>
        </div>
      </div>
    </div>
  );
}

function PhoneBooking() {
  const ref = useRef(null);
  const mounted = useNearMount(ref, { near: '50% 0px', far: '150% 0px' });
  return (
    <div ref={ref} className="st-still-wrap" role="img" aria-label={ALT[4]}>
      {mounted && (
        <Suspense fallback={null}>
          <div className="st-player"><LiveSlide inputProps={slideProps('b', { call: true, live: { slot: 1 } })} mode="still" /></div>
        </Suspense>
      )}
    </div>
  );
}

function Phone() {
  const theme = useTheme();
  const root = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(Q.phone, () => {
      gsap.utils.toArray(root.current.querySelectorAll('.st-unit')).forEach((u) => gsap.from(u, { autoAlpha: 0, y: 16, duration: 0.5, ease: 'power3.out', scrollTrigger: { trigger: u, start: 'top 85%', once: true } }));
    });
    mm.add(Q.reduce, () => fadeFallback(root.current));
    return () => mm.revert();
  }, { scope: root });
  const stills = [`/landing/step-studio-${theme}.webp`, `/landing/step-launch-${theme}.webp`, '/landing/slide-title.webp', '/landing/slide-pricing-call.webp'];
  return (
    <div ref={root} className="st-units">
      {STEPS.map((s, i) => (
        <article key={i} className="st-unit" data-reveal>
          {i < 4 ? (
            <div className="st-still-wrap"><img className="st-pstill" src={stills[i]} width="1280" height={i < 2 ? 720 : 800} alt={ALT[i]} loading="lazy" decoding="async" /></div>
          ) : <PhoneBooking />}
          <p className="st-num">{num(i)}</p>
          <h3 className="st-title">{s.title}</h3>
          <p className="st-body">{s.body}</p>
          <div className="st-ucard"><Cards i={i} voted booked /></div>
          {i >= 2 && <p className="lp-caption st-ucap">Example deck: Acme pitching Northwind Roofing.</p>}
        </article>
      ))}
    </div>
  );
}

export default function Story({ navMark }) {
  const desk = useMedia('(min-width: 900px)');
  const root = useRef(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => revealUp(root.current.querySelector('.st-head')));
    mm.add(Q.reduce, () => fadeFallback(root.current.querySelector('.st-head')));
    return () => mm.revert();
  }, { scope: root });
  return (
    <section ref={root} className="lp-section st" id="how" aria-labelledby="how-title">
      <div className="lp-container">
        <div className="st-head">
          <h2 id="how-title" className="lp-h2" data-reveal>From a blank deck to a booked meeting.</h2>
          <p className="lp-lead" data-reveal>One call in Bell, in the order it happens.</p>
        </div>
        {desk ? <Desktop navMark={navMark} /> : <Phone />}
      </div>
    </section>
  );
}
