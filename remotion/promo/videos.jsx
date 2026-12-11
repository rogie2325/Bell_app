// Two Bell Live videos, each in a wide (1920x1080) and a tall (1080x1920) cut:
// Promo, a fast brand piece, and Walkthrough, the app shown step by step.
import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, useCurrentFrame } from 'remotion';
import { Globe, Lock } from 'lucide-react';
import chime from '../../public/landing/bell-ring.mp3';
import bedPromo from './audio/bed-promo.m4a';
import bedSaas from './audio/bed-saas.m4a';
import { Bell, C, COUNTRY, Dusk, Flag, GRAD, LiveCard, Phone, SANS, SERIF, Wordmark, clamp, prog, useSpring } from './kit';
import { FeedScreen, GateScreen, GoLiveScreen, H, LIVES, RoomScreen, StudioScreen, W } from './screens';

const TAGLINE = 'Your Virtual Lifestyle At Ease';
const S = (s) => Math.round(s * 30);

function Chimes({ at }) {
  return at.map((s, i) => <Sequence key={i} from={S(s)} durationInFrames={S(4)}><Audio src={chime} volume={0.55} /></Sequence>);
}
// fades a scene in and out over a few frames
function Fade({ dur, children, inF = 8, outF = 8 }) {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, inF, dur - outF, dur], [0, 1, 1, 0], clamp);
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
}

function EndCard({ tall, site = true }) {
  const f = useCurrentFrame();
  const a = useSpring(4); const b = prog(f, 16, 30); const c = prog(f, 26, 40);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: tall ? 26 : 18, fontFamily: SANS, color: '#fff' }}>
      <Dusk glow={1} />
      <Bell size={tall ? 300 : 230} rings={[0.3]} style={{ opacity: a }} />
      <span style={{ transform: `scale(${0.85 + a * 0.15})`, opacity: a }}><Wordmark size={tall ? 150 : 130} /></span>
      <p style={{ margin: 0, fontFamily: SERIF, fontStyle: 'italic', fontSize: tall ? 54 : 46, color: '#e4e6f2', opacity: b, transform: `translateY(${(1 - b) * 16}px)` }}>{TAGLINE}</p>
      {site && <span style={{ marginTop: 10, padding: tall ? '18px 40px' : '14px 34px', borderRadius: 999, background: GRAD, fontSize: tall ? 40 : 32, fontWeight: 700, opacity: c, transform: `scale(${0.9 + c * 0.1})`, boxShadow: '0 20px 60px rgba(124,58,237,0.45)' }}>bell-live.app</span>}
    </AbsoluteFill>
  );
}

// ---------- Promo ----------
const P = { intro: [0, 100], word: [100, 80], go: [180, 90], live: [270, 105], feed: [375, 105], room: [480, 80], end: [560, 100] };
export const PROMO_FRAMES = 660;
export const PROMO_RINGS = [0.7, 1.9, P.live[0] / 30 + 0.35, P.live[0] / 30 + 1.5, P.room[0] / 30 + 1.0, P.end[0] / 30 + 0.3];

function PromoIntro({ tall }) {
  const f = useCurrentFrame();
  const t = prog(f, 30, 44);
  const out = prog(f, 86, 100);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - out }}>
      <Dusk glow={prog(f, 0, 30)} />
      <div style={{ transform: `scale(${0.9 + prog(f, 0, 30) * 0.1 + out * 0.3})` }}><Bell size={tall ? 700 : 560} rings={[0.7, 1.9]} /></div>
      <p style={{ position: 'absolute', bottom: tall ? 420 : 120, margin: 0, fontFamily: SANS, fontWeight: 600, fontSize: tall ? 40 : 30, letterSpacing: 6, textTransform: 'uppercase', color: '#c9cbe0', opacity: t }}>Ring to enter</p>
    </AbsoluteFill>
  );
}

function PromoWord({ tall }) {
  const f = useCurrentFrame();
  const a = useSpring(0); const b = prog(f, 18, 34);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 30 }}>
      <Dusk />
      <span style={{ transform: `scale(${0.8 + a * 0.2})`, opacity: a }}><Wordmark size={tall ? 190 : 240} /></span>
      <p style={{ margin: 0, fontFamily: SERIF, fontStyle: 'italic', fontSize: tall ? 66 : 64, color: '#e4e6f2', opacity: b, transform: `translateY(${(1 - b) * 20}px)`, textAlign: 'center', padding: '0 60px' }}>{TAGLINE}</p>
    </AbsoluteFill>
  );
}

function PromoGo({ tall }) {
  const f = useCurrentFrame();
  const a = useSpring(0); const pub = f >= 42; const slide = prog(f, 42, 50);
  const seg = tall ? 760 : 820;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 50, fontFamily: SANS, color: '#fff' }}>
      <Dusk top />
      <h1 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: tall ? 210 : 220, lineHeight: 1, transform: `translateY(${(1 - a) * 40}px)`, opacity: a }}>Go live</h1>
      <div style={{ position: 'relative', width: seg, height: 120, padding: 8, borderRadius: 999, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', display: 'grid', gridTemplateColumns: '1fr 1fr', boxSizing: 'border-box', opacity: prog(f, 8, 20) }}>
        <span style={{ position: 'absolute', top: 8, bottom: 8, left: 8 + slide * (seg / 2 - 8), width: seg / 2 - 8, borderRadius: 999, background: pub ? '#0891b2' : '#7c3aed', boxShadow: `0 10px 40px ${pub ? 'rgba(8,145,178,0.6)' : 'rgba(124,58,237,0.6)'}` }} />
        {[['With friends', Lock, !pub], ['In public', Globe, pub]].map(([n, I, on]) => (
          <span key={n} style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, fontSize: 40, fontWeight: 700, color: on ? '#fff' : C.muted }}><I size={38} />{n}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
}

function PromoLive({ tall }) {
  const sc = tall ? 2.5 : 1.9;
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, top: 0, width: (tall ? 1080 : 1920) / sc, height: (tall ? 1920 : 1080) / sc, transform: `scale(${sc})`, transformOrigin: '0 0' }}>
        <GoLiveScreen ratio={sc} />
      </div>
    </AbsoluteFill>
  );
}

function PromoFeed({ tall }) {
  const f = useCurrentFrame();
  const codes = ['US', 'NG', 'JP', 'BR', 'SE', 'US', 'NG'];
  const t = prog(f, 14, 30);
  const cw = tall ? 230 : 210;
  return (
    <AbsoluteFill style={{ overflow: 'hidden', fontFamily: SANS, color: '#fff' }}>
      <Dusk />
      <AbsoluteFill style={{ transform: `perspective(1600px) rotateX(18deg) rotateZ(-8deg) scale(${tall ? 1.55 : 1.25})`, display: 'grid', alignContent: 'center', gap: 28, left: -400, right: -400 }}>
        {codes.map((code, r) => {
          const list = [...LIVES[code], ...LIVES[code], ...LIVES[code], ...LIVES[code]];
          const dx = (r % 2 ? -1 : 1) * (f * (2.2 + (r % 3) * 0.6)) - 600;
          return (
            <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 18, transform: `translateX(${dx}px)` }}>
              <span style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 12, fontSize: 30, fontWeight: 700, width: 330, justifyContent: 'flex-end' }}><Flag code={code} w={50} />{COUNTRY[code]}</span>
              {list.map(([title, host, viewers, interest], i) => <LiveCard key={i} i={i + r} title={title} host={host} viewers={viewers} interest={interest} w={cw} t={f} />)}
            </div>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(70% 60% at 50% 50%, transparent 30%, rgba(11,12,20,0.85) 80%)' }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <h2 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: tall ? 150 : 150, lineHeight: 1.02, textAlign: 'center', opacity: t, transform: `scale(${0.92 + t * 0.08})`, textShadow: '0 10px 60px rgba(0,0,0,0.9)' }}>Live from<br />everywhere</h2>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

function PromoRoom({ tall }) {
  const sc = tall ? 1.85 : 1.08;
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Dusk top />
      <Phone scale={sc}><RoomScreen t={{ ring: 1.0, stage: 1.4 }} ratio={sc} /></Phone>
    </AbsoluteFill>
  );
}

export function Promo({ layout = 'wide' }) {
  const tall = layout === 'tall';
  const seq = (k, C2, extra = {}) => <Sequence from={P[k][0]} durationInFrames={P[k][1]}><Fade dur={P[k][1]} {...extra}><C2 tall={tall} /></Fade></Sequence>;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {seq('intro', PromoIntro, { inF: 1, outF: 1 })}
      {seq('word', PromoWord)}
      {seq('go', PromoGo)}
      {seq('live', PromoLive)}
      {seq('feed', PromoFeed)}
      {seq('room', PromoRoom)}
      <Sequence from={P.end[0]} durationInFrames={P.end[1]}><Fade dur={P.end[1]} outF={1}><EndCard tall={tall} /></Fade></Sequence>
      <Audio src={bedPromo} volume={0.7} />
      <Chimes at={PROMO_RINGS} />
    </AbsoluteFill>
  );
}

// ---------- Walkthrough ----------
const STEPS = [
  { n: '01', h: 'Ring to enter', d: 'Sign in, ring the bell, you are in.', from: 90, dur: 150, El: (r) => <GateScreen ring={1.4} ratio={r} /> },
  { n: '02', h: 'Set up your studio', d: 'A title, a topic, friends or public.', from: 240, dur: 210, El: () => <StudioScreen t={{ type: 0.5, chip: 2.4, pub: 3.8, go: 6.0 }} /> },
  { n: '03', h: 'Go live', d: 'One tap and the bell rings you in.', from: 450, dur: 120, El: (r) => <GoLiveScreen ratio={r} /> },
  { n: '04', h: 'Get found', d: 'Lives in rows by country. Filter by country or interest.', from: 570, dur: 210, El: () => <FeedScreen t={{ swipe: 0.8, open: 3.2, pick: 4.8 }} /> },
  { n: '05', h: 'Live together', d: 'Chat, reactions, ring the bell, bring guests on stage.', from: 780, dur: 240, El: (r) => <RoomScreen t={{ ring: 3.0, stage: 5.0 }} ratio={r} /> },
];
export const SAAS_FRAMES = 1170;
const END = 1020;
export const SAAS_RINGS = [STEPS[0].from / 30 + 1.4, STEPS[0].from / 30 + 2.3, STEPS[2].from / 30 + 0.35, STEPS[2].from / 30 + 1.5, STEPS[4].from / 30 + 3.0, (END + 70) / 30 + 0.3];

function Title({ tall }) {
  const f = useCurrentFrame();
  const a = useSpring(2); const b = prog(f, 20, 34);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 28 }}>
      <Dusk />
      <span style={{ transform: `scale(${0.85 + a * 0.15})`, opacity: a }}><Wordmark size={tall ? 180 : 210} /></span>
      <p style={{ margin: 0, fontFamily: SERIF, fontStyle: 'italic', fontSize: tall ? 62 : 60, color: '#e4e6f2', opacity: b, textAlign: 'center', padding: '0 60px' }}>{TAGLINE}</p>
    </AbsoluteFill>
  );
}

function StepText({ step, tall }) {
  const f = useCurrentFrame();
  const a = prog(f, 4, 18); const b = prog(f, 10, 24); const out = prog(f, step.dur - 10, step.dur);
  return (
    <div style={{ display: 'grid', gap: tall ? 18 : 22, justifyItems: tall ? 'center' : 'start', textAlign: tall ? 'center' : 'left', opacity: 1 - out, fontFamily: SANS, color: '#fff' }}>
      <span style={{ padding: '8px 18px', borderRadius: 999, background: GRAD, fontWeight: 700, fontSize: tall ? 30 : 26, opacity: a }}>{step.n}</span>
      <h2 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: tall ? 104 : 112, lineHeight: 1, opacity: a, transform: `translateY(${(1 - a) * 24}px)` }}>{step.h}</h2>
      <p style={{ margin: 0, fontSize: tall ? 38 : 34, lineHeight: 1.35, color: '#c9cbe0', maxWidth: tall ? 900 : 640, opacity: b, transform: `translateY(${(1 - b) * 16}px)` }}>{step.d}</p>
    </div>
  );
}

function Rail({ tall }) {
  // progress dots for the five steps
  const f = useCurrentFrame();
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      {STEPS.map((s) => {
        const k = interpolate(f, [s.from, s.from + s.dur], [0, 1], clamp);
        return <span key={s.n} style={{ width: tall ? 110 : 90, height: 6, borderRadius: 6, background: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${k * 100}%`, background: GRAD }} /></span>;
      })}
    </div>
  );
}

const FEATURES = ['Ring to enter', 'Go live', 'Friends or public', 'Rows by country', 'Country and interest filters', 'Reactions', 'Ring the bell', 'Guests on stage'];
function Recap({ tall }) {
  const f = useCurrentFrame();
  const out = prog(f, 62, 74);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - out }}>
      <Dusk />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'center', maxWidth: tall ? 900 : 1400 }}>
        {FEATURES.map((n, i) => {
          const k = prog(f, i * 4, i * 4 + 12);
          return <span key={n} style={{ padding: tall ? '20px 32px' : '18px 30px', borderRadius: 999, fontFamily: SANS, fontWeight: 700, fontSize: tall ? 40 : 36, color: '#fff', background: i % 3 === 0 ? GRAD : 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', opacity: k, transform: `translateY(${(1 - k) * 30}px) scale(${0.9 + k * 0.1})` }}>{n}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
}

export function Walkthrough({ layout = 'wide' }) {
  const tall = layout === 'tall';
  const sc = tall ? 1.6 : 1.02;
  const f = useCurrentFrame();
  const phoneIn = prog(f, 90, 110); const phoneOut = prog(f, END - 14, END);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Sequence durationInFrames={90}><Fade dur={90} inF={1}><Title tall={tall} /></Fade></Sequence>
      <Sequence from={90} durationInFrames={END - 90}>
        <AbsoluteFill><Dusk top /></AbsoluteFill>
      </Sequence>
      {f >= 90 && f < END && (
        <div style={{ position: 'absolute', ...(tall ? { left: (1080 - (W + 24) * sc) / 2, top: 470 } : { left: 1060, top: (1080 - (H + 24) * sc) / 2 }),
          opacity: phoneIn * (1 - phoneOut), transform: `translateY(${(1 - phoneIn) * 80}px)` }}>
          <Phone scale={sc}>
            {STEPS.map((s) => (
              <Sequence key={s.n} from={s.from} durationInFrames={s.dur} layout="none">
                <Fade dur={s.dur} inF={6} outF={6}>{s.El(sc)}</Fade>
              </Sequence>
            ))}
          </Phone>
        </div>
      )}
      {STEPS.map((s) => (
        <Sequence key={s.n} from={s.from} durationInFrames={s.dur} layout="none">
          <div style={{ position: 'absolute', ...(tall ? { left: 60, right: 60, top: 90, display: 'grid', justifyItems: 'center' } : { left: 170, top: 0, bottom: 0, width: 760, display: 'grid', alignContent: 'center' }) }}>
            <StepText step={s} tall={tall} />
          </div>
        </Sequence>
      ))}
      {f >= 90 && f < END && <div style={{ position: 'absolute', ...(tall ? { left: 0, right: 0, bottom: 40, display: 'flex', justifyContent: 'center' } : { left: 170, bottom: 90 }), opacity: phoneIn * (1 - phoneOut) }}><Rail tall={tall} /></div>}
      <Sequence from={END} durationInFrames={75}><Recap tall={tall} /></Sequence>
      <Sequence from={END + 70} durationInFrames={SAAS_FRAMES - END - 70}><Fade dur={SAAS_FRAMES - END - 70} outF={1}><EndCard tall={tall} /></Fade></Sequence>
      <Audio src={bedSaas} volume={0.65} />
      <Chimes at={SAAS_RINGS} />
    </AbsoluteFill>
  );
}
