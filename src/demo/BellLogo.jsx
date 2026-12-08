import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { BELL_LOTTIE } from './bellLottie';
import './bell-logo.css';

// Bell's mark: the ringing bell from the original Bell welcome card, on its
// own (no circle). A plain bell icon shows until the animation has loaded
// (or if it never does), so the spot is never empty.
export default function BellLogo({ size = 34, className = '', animated = true }) {
  const [player, setPlayer] = useState(null);
  const [ready, setReady] = useState(false);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const play = animated && !reduce;

  useEffect(() => {
    if (!player) return undefined;
    const onLoad = () => setReady(true);
    player.addEventListener('load', onLoad);
    if (player.isLoaded) setReady(true);
    return () => player.removeEventListener('load', onLoad);
  }, [player]);

  return (
    <span className={`bell-logo ${play ? 'ringing' : ''} ${ready ? 'ready' : ''} ${className}`} style={{ width: size, height: size }} aria-label="Bell" role="img">
      <Bell className="bell-logo-still" size={Math.round(size * 0.62)} strokeWidth={2.2} />
      {play && <span className="bell-logo-anim"><DotLottieReact src={BELL_LOTTIE} loop autoplay dotLottieRefCallback={setPlayer} /></span>}
    </span>
  );
}
