// Calls to action. They are links (not buttons) so they keep the landing's
// type size, and they warm the /demo chunk on hover or focus.
import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { preloadDemo } from '../preloadDemo';
import { magnetic, useGSAP } from './anim';
import { INVITE_ONLY } from '../inviteOnly';

const warm = () => { preloadDemo().catch(() => {}); };

export function StartLink({ signedIn, className = 'lp-btn lp-btn--primary', short = false, icon = true, magnet = false }) {
  const ref = useRef(null);
  useGSAP(() => (magnet ? magnetic(ref.current) : undefined), { scope: ref, dependencies: [magnet] });
  // while Bell Live is invite only there is no public sign-up to send people to
  const to = signedIn || INVITE_ONLY ? '/demo' : '/demo?mode=signup';
  const label = signedIn ? 'Open Studio' : 'Start a deck';
  return (
    <Link ref={ref} to={to} className={className} onPointerEnter={warm} onFocus={warm}>
      <span className="mag-label">
        {short && !signedIn ? (<><span className="lp-long">{label}</span><span className="lp-short">Start</span></>) : label}
        {icon && <ArrowRight size={16} aria-hidden="true" />}
      </span>
    </Link>
  );
}

export function SignInLink({ className = 'lp-btn lp-btn--text', children = 'Sign in' }) {
  return <Link to="/demo" className={className} onPointerEnter={warm} onFocus={warm}>{children}</Link>;
}
