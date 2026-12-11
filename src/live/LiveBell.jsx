// Bell's own 3D bell, the one on the sign-in card: it rings when you pass
// over it or tap it.
import React from 'react';
import Bell3D from '../slides/bell/Bell3D';
import { ringLocal } from '../slides/bell/ring';

export default function LiveBell({ size = 52 }) {
  return (
    <span style={{ position: 'relative', display: 'inline-block', width: size, height: size, flex: 'none' }} onPointerEnter={() => ringLocal()}>
      <Bell3D kind="hero" w="100%" h="100%" hint={false} bleed={0.3} />
    </span>
  );
}
