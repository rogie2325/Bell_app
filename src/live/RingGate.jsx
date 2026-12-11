// After signing in, you ring the bell to come in. The 3D bell from the
// sign-in waits in the middle; one tap (or Enter) rings it and opens Bell.
import React, { useEffect, useState } from 'react';
import Bell3D from '../slides/bell/Bell3D';
import { onRing, ringLocal } from '../slides/bell/ring';
import FeatureBadges from './FeatureBadges';

export default function RingGate({ onEnter }) {
  const [rung, setRung] = useState(false);
  useEffect(() => onRing(() => setRung(true)), []);
  useEffect(() => { if (!rung) return undefined; const t = setTimeout(() => onEnter?.(), 1300); return () => clearTimeout(t); }, [rung, onEnter]);
  return (
    <main className={`lx lx-gate ${rung ? 'rung' : ''}`}>
      <div className="lx-horizon" aria-hidden="true" />
      <FeatureBadges />
      <p className="lx-gate-hi">You're in</p>
      <button type="button" className="lx-gate-bell" aria-label="Ring the bell to enter Bell" onClick={() => ringLocal()}>
        <span className="lx-golive-wave" aria-hidden="true" />
        <span className="lx-golive-wave w2" aria-hidden="true" />
        <span className="lx-gate-3d" aria-hidden="true"><Bell3D kind="hero" w="100%" h="100%" hint={false} bleed={0.3} /></span>
      </button>
      <p className="lx-gate-h">{rung ? 'Welcome to Bell' : 'Ring the bell to enter'}</p>
      <p className="lx-gate-sub">{rung ? 'Opening' : 'Tap the bell'}</p>
    </main>
  );
}
