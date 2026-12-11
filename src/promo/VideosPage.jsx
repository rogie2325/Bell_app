// /videos on preview builds only: the Bell Live promo and walkthrough drafts,
// played straight from their Remotion code so they can be watched on a phone
// before any file is rendered.
import React, { useState } from 'react';
import { Player } from '@remotion/player';
import { PROMO_FRAMES, Promo, SAAS_FRAMES, Walkthrough } from '../../remotion/promo/videos';

const VIDEOS = {
  promo: { label: 'Promo', component: Promo, frames: PROMO_FRAMES },
  saas: { label: 'Walkthrough', component: Walkthrough, frames: SAAS_FRAMES },
};

export default function VideosPage() {
  const narrow = typeof window !== 'undefined' && window.innerWidth < 700;
  const [which, setWhich] = useState('promo');
  const [layout, setLayout] = useState(narrow ? 'tall' : 'wide');
  const v = VIDEOS[which];
  const tall = layout === 'tall';
  const pill = (on) => ({ height: 40, padding: '0 16px', borderRadius: 999, border: 0, font: '600 14px Inter, system-ui, sans-serif', cursor: 'pointer',
    color: '#fff', background: on ? 'linear-gradient(135deg, #7c3aed, #06b6d4)' : 'rgba(255,255,255,0.1)' });
  return (
    <main style={{ minHeight: '100dvh', background: '#0b0c14', color: '#f1f2f8', fontFamily: 'Inter, system-ui, sans-serif', padding: '20px 14px 40px', boxSizing: 'border-box', display: 'grid', gap: 14, justifyItems: 'center', alignContent: 'start' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {Object.entries(VIDEOS).map(([id, x]) => <button key={id} type="button" style={pill(which === id)} onClick={() => setWhich(id)}>{x.label}</button>)}
        <span style={{ width: 8 }} />
        <button type="button" style={pill(!tall)} onClick={() => setLayout('wide')}>Wide</button>
        <button type="button" style={pill(tall)} onClick={() => setLayout('tall')}>Phone</button>
      </div>
      <div style={{ width: tall ? 'min(100%, calc((100dvh - 110px) * 9 / 16))' : 'min(100%, 1280px)' }}>
        <Player key={`${which}-${layout}`} component={v.component} inputProps={{ layout }} durationInFrames={v.frames} fps={30}
          compositionWidth={tall ? 1080 : 1920} compositionHeight={tall ? 1920 : 1080}
          style={{ width: '100%', borderRadius: 16, overflow: 'hidden' }} controls loop clickToPlay acknowledgeRemotionLicense />
      </div>
      <p style={{ margin: 0, fontSize: 13, color: '#9095b5' }}>Draft. Tap play for sound.</p>
    </main>
  );
}
