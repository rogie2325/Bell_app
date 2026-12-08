// "Elijah × Molsbee Roofing": the presenter and the prospect side by side,
// copied from the portfolio's duo badge so both sides feel like one team.
import React, { useRef, useState } from 'react';
import { EASE, gsap, reduced, useGSAP } from './motion';

const initials = (name = '') => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function Round({ src, fallback, className }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) return <img className={className} src={src} alt="" onError={() => setBroken(true)} draggable="false" />;
  // the initials sit in their own element so their smaller text never shrinks the circle
  return <span className={`${className} duo-fallback`}><b>{fallback}</b></span>;
}

export default function CollabBadge({ collab, size = 'md', className = '' }) {
  const ref = useRef(null);
  const ready = Boolean(collab?.presenterName && collab?.prospectName);

  // the two faces pop in with a little spring, the × and the prospect's name settle after
  useGSAP(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const q = gsap.utils.selector(el);
    const tl = gsap.timeline();
    tl.fromTo(q('.duo__a, .duo__b'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: EASE.spring, stagger: 0.12, clearProps: 'transform,opacity,visibility' }, 0);
    tl.fromTo(q('i'), { autoAlpha: 0, scale: 0.5 }, { autoAlpha: 0.6, scale: 1, duration: 0.4, ease: EASE.spring, clearProps: 'transform,opacity,visibility' }, 0.08);
    tl.fromTo(q('em'), { autoAlpha: 0, x: -6 }, { autoAlpha: 1, x: 0, duration: 0.5, ease: EASE.out, clearProps: 'transform,opacity,visibility' }, 0.16);
  }, { dependencies: [ready, collab?.presenterPhoto, collab?.prospectLogo], scope: ref, revertOnUpdate: true });

  if (!ready) return null;
  const first = collab.presenterName.split(/\s+/)[0];
  return (
    <span ref={ref} className={`duo duo-${size} ${className}`} aria-label={`${first} and ${collab.prospectName}`}>
      <Round className="duo__a" src={collab.presenterPhoto} fallback={initials(collab.presenterName)} />
      {first} <i aria-hidden="true">&times;</i>
      {collab.prospectLogo && <Round className="duo__b" src={collab.prospectLogo} fallback={initials(collab.prospectName)} />}
      <em>{collab.prospectName}</em>
    </span>
  );
}
