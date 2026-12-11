// Shared pieces for the Bell Live promo and walkthrough videos: brand colours,
// fonts, the dusk background, the 3D bell stepped frame by frame, the wordmark,
// and small copies of the Live screens' parts (badges, cards, flags, pills).
import React, { useEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { createBellScene } from '../../src/slides/bell/bellScene';
import interUrl from '../../public/fonts/inter-latin-wght-normal.woff2';
import serifUrl from '../../public/fonts/instrument-serif-latin-400-normal.woff2';
import serifItUrl from '../../public/fonts/instrument-serif-latin-400-italic.woff2';

export const C = {
  bg: '#0b0c14', ink: '#f1f2f8', muted: '#9095b5', hair: 'rgba(255,255,255,0.08)', panel: 'rgba(20,22,37,0.9)',
  card: '#14162a', violet: '#7c3aed', cyan: '#06b6d4', red: '#ef4444', deep: '#12142a',
};
export const GRAD = 'linear-gradient(135deg, #7c3aed, #06b6d4)';
export const SERIF = "'Instrument Serif', Georgia, serif";
export const SANS = 'Inter, system-ui, sans-serif';

// fonts load once, before the first frame
if (typeof document !== 'undefined' && !window.__bellFonts) {
  window.__bellFonts = true;
  const h = delayRender('fonts');
  const faces = [
    new FontFace('Inter', `url(${interUrl}) format('woff2')`, { weight: '100 900' }),
    new FontFace('Instrument Serif', `url(${serifUrl}) format('woff2')`),
    new FontFace('Instrument Serif', `url(${serifItUrl}) format('woff2')`, { style: 'italic' }),
  ];
  Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)))).then(() => continueRender(h), () => continueRender(h));
}

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
export const ease = (t) => 1 - (1 - t) ** 3;
// 0 to 1 over [a, b] frames, eased
export const prog = (f, a, b) => ease(interpolate(f, [a, b], [0, 1], clamp));
export function useSpring(delay = 0, config = { damping: 14, mass: 0.7 }) {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config });
}

// the dusk backdrop: near black with the violet to cyan glow rising from below
export function Dusk({ glow = 1, top = false }) {
  const f = useCurrentFrame();
  const drift = Math.sin(f / 60) * 3;
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: 'hidden' }}>
      <AbsoluteFill style={{ opacity: glow, background: `radial-gradient(60% 45% at ${50 + drift}% 108%, rgba(124,58,237,0.55), rgba(6,182,212,0.2) 45%, transparent 72%)` }} />
      {top && <AbsoluteFill style={{ opacity: glow * 0.6, background: 'radial-gradient(45% 35% at 50% -5%, rgba(6,182,212,0.25), transparent 70%)' }} />}
    </AbsoluteFill>
  );
}

// The real 3D bell from the sign-in, moved on one frame at a time so every
// render is the same. `rings` are seconds (from the bell's own start) when it rings.
export function Bell({ size, rings = [], ratio = 1, style }) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const canvas = useRef(null); const api = useRef(null); const sim = useRef(0);
  const [handle] = useState(() => delayRender('bell'));
  const ringAt = rings.map((s) => Math.round(s * fps));
  const make = () => {
    api.current?.dispose();
    api.current = createBellScene(canvas.current, { kind: 'hero', manual: true, fixedRatio: ratio });
    sim.current = 0;
  };
  useEffect(() => { make(); continueRender(handle); return () => { api.current?.dispose(); api.current = null; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!api.current) return;
    const h = delayRender('bell frame');
    if (frame < sim.current) make();
    let stepped = false;
    while (sim.current < frame) {
      sim.current += 1;
      if (ringAt.includes(sim.current)) api.current.ring();
      api.current.step(1 / fps); stepped = true;
    }
    if (!stepped) { if (ringAt.includes(0) && frame === 0) api.current.ring(); api.current.step(0.0001); }
    continueRender(h);
  }, [frame]); // eslint-disable-line react-hooks/exhaustive-deps
  const bleed = 0.3;
  return (
    <div style={{ position: 'relative', width: size, height: size, ...style }}>
      <canvas ref={canvas} style={{ position: 'absolute', left: `${-bleed * 100}%`, top: `${-bleed * 100}%`, width: `${100 + bleed * 200}%`, height: `${100 + bleed * 200}%` }} />
    </div>
  );
}

// the red dot that blinks like the app's (1.4s cycle)
export function Dot({ size = 10, color = C.red, still = false }) {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const o = still ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.cos((f / fps) * (2 * Math.PI / 1.4)));
  return <span style={{ display: 'inline-block', width: size, height: size, borderRadius: '50%', background: color, opacity: o, flex: 'none' }} />;
}

// "Bell" in the serif with the red-dot "Live" beside it
export function Wordmark({ size = 120, color = '#fff' }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.16, color }}>
      <span style={{ fontFamily: SERIF, fontSize: size, lineHeight: 1, letterSpacing: -size * 0.01 }}>Bell</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.09, padding: `${size * 0.06}px ${size * 0.16}px`, borderRadius: size * 0.14, background: 'rgba(239,68,68,0.14)', border: `${Math.max(1, size * 0.012)}px solid rgba(239,68,68,0.5)`, fontFamily: SANS, fontWeight: 700, fontSize: size * 0.3, letterSpacing: size * 0.01, transform: `translateY(${size * 0.04}px)` }}>
        <Dot size={size * 0.14} />Live
      </span>
    </span>
  );
}

export function LiveBadge({ scale = 1 }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 * scale, padding: `${4 * scale}px ${9 * scale}px`, borderRadius: 8 * scale, background: C.red, color: '#fff', fontFamily: SANS, fontSize: 12 * scale, fontWeight: 700 }}>
      <Dot size={7 * scale} color="#fff" />LIVE
    </span>
  );
}

export function Chip({ children, style }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 9px', borderRadius: 8, background: 'rgba(0,0,0,0.45)', fontFamily: SANS, fontSize: 12, fontWeight: 600, color: '#fff', ...style }}>{children}</span>;
}

// simple flags drawn in code (no emoji font needed)
export function Flag({ code, w = 26 }) {
  const h = w * 0.68;
  const box = { width: w, height: h, borderRadius: w * 0.14, overflow: 'hidden', display: 'inline-block', flex: 'none', boxShadow: '0 0 0 1px rgba(255,255,255,0.15)' };
  const svg = {
    US: <><rect width="30" height="20" fill="#b22234" />{[1, 3, 5, 7, 9, 11].map((i) => <rect key={i} y={i * 20 / 13} width="30" height={20 / 13} fill="#fff" />)}<rect width="13" height={20 * 7 / 13} fill="#3c3b6e" /></>,
    NG: <><rect width="30" height="20" fill="#fff" /><rect width="10" height="20" fill="#008751" /><rect x="20" width="10" height="20" fill="#008751" /></>,
    JP: <><rect width="30" height="20" fill="#fff" /><circle cx="15" cy="10" r="6" fill="#bc002d" /></>,
    BR: <><rect width="30" height="20" fill="#009c3b" /><path d="M15 2 28 10 15 18 2 10z" fill="#ffdf00" /><circle cx="15" cy="10" r="4.6" fill="#002776" /></>,
    SE: <><rect width="30" height="20" fill="#006aa7" /><rect x="9" width="4" height="20" fill="#fecc00" /><rect y="8" width="30" height="4" fill="#fecc00" /></>,
    FR: <><rect width="30" height="20" fill="#fff" /><rect width="10" height="20" fill="#0055a4" /><rect x="20" width="10" height="20" fill="#ef4135" /></>,
    JM: <><rect width="30" height="20" fill="#009b3a" /><path d="M0 0 15 10 0 20zM30 0 15 10 30 20z" fill="#000" /><path d="M0 0 30 20M30 0 0 20" stroke="#fed100" strokeWidth="3.4" /></>,
    GH: <><rect width="30" height="20" fill="#ce1126" /><rect y="6.67" width="30" height="6.67" fill="#fcd116" /><rect y="13.33" width="30" height="6.67" fill="#006b3f" /><path d="M15 7.4l.9 2.6h2.7l-2.2 1.6.8 2.6-2.2-1.6-2.2 1.6.8-2.6-2.2-1.6h2.7z" fill="#000" /></>,
  }[code];
  return <span style={box}><svg viewBox="0 0 30 20" width={w} height={h} preserveAspectRatio="none" style={{ display: 'block' }}>{svg}</svg></span>;
}

export const COUNTRY = { US: 'United States', NG: 'Nigeria', JP: 'Japan', BR: 'Brazil', SE: 'Sweden', FR: 'France', JM: 'Jamaica', GH: 'Ghana' };

const CARD_BG = ['linear-gradient(160deg, #4c1d95, #0e7490)', 'linear-gradient(160deg, #1e1b4b, #7c3aed)', 'linear-gradient(160deg, #164e63, #312e81)'];
// A someone-on-camera stand-in: soft light and a silhouette, no real person.
export function Cam({ i = 0, style, t = 0 }) {
  const hues = [['#a78bfa', '#22d3ee'], ['#f472b6', '#818cf8'], ['#34d399', '#60a5fa'], ['#fbbf24', '#f472b6'], ['#38bdf8', '#a78bfa']][i % 5];
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: CARD_BG[i % 3], ...style }}>
      <div style={{ position: 'absolute', width: '90%', height: '60%', left: `${-10 + Math.sin(t / 40 + i) * 8}%`, top: '8%', borderRadius: '50%', background: hues[0], filter: 'blur(40px)', opacity: 0.45 }} />
      <div style={{ position: 'absolute', width: '70%', height: '50%', right: `${-15 + Math.cos(t / 50 + i) * 8}%`, bottom: '18%', borderRadius: '50%', background: hues[1], filter: 'blur(44px)', opacity: 0.35 }} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" style={{ position: 'absolute', left: '15%', right: '15%', bottom: 0, width: '70%', height: '68%', opacity: 0.5 }}>
        <circle cx="50" cy="38" r="17" fill="rgba(8,8,20,0.55)" />
        <path d="M14 100c2-26 18-38 36-38s34 12 36 38z" fill="rgba(8,8,20,0.55)" />
      </svg>
    </div>
  );
}

// one live in the feed, like the app's card
export function LiveCard({ i = 0, title, host, viewers, interest, w = 150, t = 0 }) {
  return (
    <div style={{ position: 'relative', width: w, height: w * 13 / 9, borderRadius: 22, overflow: 'hidden', flex: 'none', color: '#fff', fontFamily: SANS }}>
      <Cam i={i} t={t} />
      <div style={{ position: 'absolute', inset: 0, padding: 12, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.45))' }}>
        <span style={{ display: 'flex', gap: 6 }}><LiveBadge /><Chip><UsersIcon />{viewers}</Chip></span>
        <span>
          {interest && <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: 999, background: 'rgba(255,255,255,0.18)', fontSize: 11, fontWeight: 600, marginBottom: 6 }}>{interest}</span>}
          <b style={{ display: 'block', fontSize: 15, lineHeight: 1.2 }}>{title}</b>
          <small style={{ fontSize: 12, opacity: 0.85 }}>{host}</small>
        </span>
      </div>
    </div>
  );
}
function UsersIcon() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6" /></svg>;
}

// a tap: a ring that grows and fades where a finger pressed
export function Tap({ x, y, at, scale = 1 }) {
  const f = useCurrentFrame();
  const k = interpolate(f - at, [-6, 0, 14], [0, 1, 1], clamp);
  const r = interpolate(f - at, [0, 14], [0, 1], clamp);
  if (f < at - 8 || f > at + 16) return null;
  return (
    <>
      <div style={{ position: 'absolute', left: x - 22 * scale, top: y - 22 * scale, width: 44 * scale, height: 44 * scale, borderRadius: '50%', background: 'rgba(255,255,255,0.55)', opacity: k * (1 - r * 0.8), transform: `scale(${1 - r * 0.25})`, zIndex: 50 }} />
      <div style={{ position: 'absolute', left: x - 22 * scale, top: y - 22 * scale, width: 44 * scale, height: 44 * scale, borderRadius: '50%', border: `${2 * scale}px solid #fff`, opacity: (1 - r) * k, transform: `scale(${1 + r * 1.4})`, zIndex: 50 }} />
    </>
  );
}

// a phone: the screen is laid out at w x h and the whole thing scaled
export function Phone({ w = 400, h = 840, scale = 1, children, style }) {
  return (
    <div style={{ width: (w + 24) * scale, height: (h + 24) * scale, position: 'relative', ...style }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: w + 24, height: h + 24, transform: `scale(${scale})`, transformOrigin: '0 0', borderRadius: 64, padding: 12, boxSizing: 'border-box',
        background: 'linear-gradient(160deg, #2a2d45, #0f1020)', boxShadow: '0 40px 120px rgba(0,0,0,0.6), 0 0 0 1.5px rgba(255,255,255,0.12) inset, 0 0 80px rgba(124,58,237,0.25)' }}>
        <div style={{ position: 'relative', width: w, height: h, borderRadius: 52, overflow: 'hidden', background: C.bg, color: C.ink, fontFamily: SANS }}>
          {children}
          <div style={{ position: 'absolute', top: 12, left: '50%', width: 110, height: 30, marginLeft: -55, borderRadius: 20, background: '#000', zIndex: 60 }} />
        </div>
      </div>
    </div>
  );
}
