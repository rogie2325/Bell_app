// The moment a host goes live: the 3D bell from the sign-in rings twice,
// rings of light spread out, and "You're now live" shows with the red LIVE
// dot. It clears by itself after a few seconds, or on a tap.
import React, { useEffect } from 'react';
import Bell3D from '../slides/bell/Bell3D';
import { ringLocal } from '../slides/bell/ring';
import { VIS } from './visibility';

export default function GoLiveIntro({ visibility = 'friends', onDone }) {
  const V = VIS[visibility] || VIS.friends;
  useEffect(() => {
    const t = [setTimeout(() => ringLocal(), 350), setTimeout(() => ringLocal(), 1500), setTimeout(() => onDone?.(), 3400)];
    return () => t.forEach(clearTimeout);
  }, [onDone]);
  return (
    <div className="lx-golive" role="status" aria-live="assertive" onClick={() => onDone?.()}>
      <div className="lx-golive-bell">
        <span className="lx-golive-wave" aria-hidden="true" />
        <span className="lx-golive-wave w2" aria-hidden="true" />
        <span className="lx-golive-wave w3" aria-hidden="true" />
        <span className="lx-golive-3d" aria-hidden="true"><Bell3D kind="hero" w="100%" h="100%" hint={false} bleed={0.3} /></span>
      </div>
      <span className="lx-badge lx-golive-badge"><span className="lx-dot" aria-hidden="true" />LIVE</span>
      <p className="lx-golive-h">You're now live</p>
      <p className="lx-golive-sub"><V.Icon size={15} aria-hidden="true" />{visibility === 'public' ? 'Anyone on Bell can watch' : 'Only friends you invite can join'}</p>
    </div>
  );
}
