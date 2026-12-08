// First-run guide for Bell Demo. Shown once per browser, reopenable from the
// help button. Uses localStorage only as a convenience flag.
import React, { useEffect, useRef, useState } from 'react';
import BellLogo from './BellLogo';
import { ArrowRight, Contact, LayoutTemplate, Link2, Mic, Play, Wand2, X } from 'lucide-react';
import { gsap, useGSAP, DUR, reveal, pop } from './motion';
import './motion-studio.css';

const SLIDES = [
  {
    logo: true,
    title: 'Welcome to Bell Demo',
    text: 'Run sales demos where your talking points come alive on screen. You talk, and 3D visuals appear behind you for everyone on the call.',
  },
  {
    Icon: LayoutTemplate,
    title: 'Start from a template',
    text: 'Pick the kind of call: product demo, discovery, pilot proposal, or agency pitch. Each one has a proven structure.',
  },
  {
    Icon: Contact,
    title: 'Tell it who you are meeting',
    text: 'Add the company, the person, and what they care about, or import them straight from HubSpot.',
  },
  {
    Icon: Wand2,
    title: 'Let AI write the deck',
    text: 'Upload your existing deck or one-pager. The AI rewrites it around this prospect and only uses numbers from your material.',
  },
  {
    Icon: Play,
    title: 'Present it live',
    text: 'Start the demo, copy the guest link, and press the right arrow to move through cues. Voice cues can advance for you when you say the key phrase.',
    extras: [
      { Icon: Link2, t: 'Guests join from a link, no account' },
      { Icon: Mic, t: 'A private assistant helps with objections' },
    ],
  },
];

export default function OnboardingGuide({ onClose, onStart, inEditor = false }) {
  const [i, setI] = useState(0);
  const slide = SLIDES[i];
  const last = i === SLIDES.length - 1;
  const cardRef = useRef(null);
  const prevI = useRef(i);

  // the card opens with a soft scale and rise
  useGSAP(() => {
    const t = reveal(cardRef.current, { y: 18, scale: 0.94, duration: DUR.md });
    t?.eventCallback('onComplete', () => gsap.set(cardRef.current, { clearProps: 'transform' }));
  }, { scope: cardRef });
  // each slide: the active dot springs and any extra pills pop in after the copy
  useGSAP(() => {
    const before = prevI.current;
    prevI.current = i;
    const root = cardRef.current;
    const dot = root?.querySelector('.bd-guide-dots button.on');
    if (before !== i && dot) pop(dot, { from: 0.6, duration: 0.45 });
    const extras = root?.querySelectorAll('.bd-guide-copy li');
    if (extras?.length) pop(extras, { delay: 0.2, stagger: 0.08 });
    return () => { prevI.current = before; };
  }, { scope: cardRef, dependencies: [i] });

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="bd-guide-backdrop" onClick={onClose}>
      <div className="bd-guide bd-gsap-entry" ref={cardRef} role="dialog" aria-modal="true" aria-label="How Bell Demo works" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="bd-icon bd-guide-close" onClick={onClose} aria-label="Close guide"><X size={16} /></button>
        <div className="bd-guide-visual" key={i}>
          {slide.logo
            ? <span className="bd-guide-orb logo"><BellLogo size={88} /></span>
            : <span className="bd-guide-orb"><slide.Icon size={30} /></span>}
          <span className="bd-guide-ring" />
          <span className="bd-guide-ring r2" />
        </div>
        <div className="bd-guide-copy" key={`c${i}`}>
          <span className="bd-step-n">{i + 1} of {SLIDES.length}</span>
          <h2>{slide.title}</h2>
          <p>{slide.text}</p>
          {slide.extras && (
            <ul>
              {slide.extras.map(({ Icon, t }) => <li key={t}><Icon size={15} />{t}</li>)}
            </ul>
          )}
        </div>
        <div className="bd-guide-foot">
          <div className="bd-guide-dots">
            {SLIDES.map((s, j) => <button type="button" key={s.title} className={j === i ? 'on' : ''} onClick={() => setI(j)} aria-label={`Go to step ${j + 1}`} />)}
          </div>
          <div className="bd-guide-actions">
            {!last && <button type="button" className="bd-pill small ghost" onClick={onClose}>Skip</button>}
            {last ? (
              <button type="button" className="bd-pill small primary" onClick={onStart}>
                {inEditor ? 'Get started' : 'Try it with a sample prospect'} <ArrowRight size={15} />
              </button>
            ) : (
              <button type="button" className="bd-pill small primary" onClick={() => setI(i + 1)}>Next <ArrowRight size={15} /></button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
