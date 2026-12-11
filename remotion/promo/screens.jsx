// The Live screens, redrawn for video at a phone's size (W x H) and moved by
// frame: ring to enter, the studio, "You're now live", the feed, and a live.
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Bell as BellIcon, ChevronDown, CircleHelp, Globe, Hand, Heart, Laugh, Lock, PartyPopper, Radio, Search, Sparkles, ThumbsUp, Users, X } from 'lucide-react';
import markUrl from '../../public/brand/bell-mark.svg';
import { Bell, C, COUNTRY, Cam, Chip, Dot, Flag, GRAD, LiveBadge, LiveCard, SANS, SERIF, Tap, clamp, prog } from './kit';

export const W = 400; export const H = 840;
const S = (s) => Math.round(s * 30);

function Header({ small }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: SERIF, fontSize: small ? 26 : 30, color: '#fff' }}>
      <img src={markUrl} style={{ width: 30, height: 30 }} />Bell
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px', borderRadius: 8, background: 'rgba(239,68,68,0.16)', fontFamily: SANS, fontSize: 12, fontWeight: 700 }}><Dot size={7} />Live</span>
    </div>
  );
}

// 1. ring to enter (rings at `ring` seconds)
export function GateScreen({ ring = 1.6, ratio = 1 }) {
  const f = useCurrentFrame();
  const rung = f >= S(ring);
  const out = prog(f, S(ring) + 24, S(ring) + 36);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(60% 45% at 50% 108%, rgba(124,58,237,0.55), rgba(6,182,212,0.2) 45%, transparent 72%)' }} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', gap: 6, opacity: 1 - out * 0.6, transform: `scale(${1 + out * 0.15})` }}>
        <p style={{ margin: 0, color: C.muted, fontSize: 15, fontWeight: 600, letterSpacing: 1 }}>You're in</p>
        <Bell size={250} rings={[ring, ring + 0.9]} ratio={ratio} />
        <p style={{ margin: 0, fontFamily: SERIF, fontSize: 34 }}>{rung ? 'Welcome to Bell' : 'Ring the bell to enter'}</p>
        <p style={{ margin: 0, color: C.muted, fontSize: 14 }}>{rung ? 'Opening' : 'Tap the bell'}</p>
      </AbsoluteFill>
      <Tap x={W / 2} y={H / 2 - 20} at={S(ring)} />
    </AbsoluteFill>
  );
}

// 2. the studio: title types in, Trivia picked, Friends switches to Public, Go live pressed
export function StudioScreen({ t: { type = 0.4, chip = 2.2, pub = 3.4, go = 5.2 } = {} }) {
  const f = useCurrentFrame();
  const title = 'Friday night trivia';
  const typed = title.slice(0, Math.floor(interpolate(f, [S(type), S(type) + 34], [0, title.length], clamp)));
  const picked = f >= S(chip);
  const isPub = f >= S(pub);
  const slide = prog(f, S(pub), S(pub) + 8);
  const press = f >= S(go) && f < S(go) + 6 ? 0.95 : 1;
  const cardIn = prog(f, 0, 12);
  const interests = ['Talk', 'Music', 'Gaming', 'Trivia', 'Art', 'Sports', 'Comedy', 'Learning'];
  return (
    <AbsoluteFill style={{ background: 'rgba(0,0,0,0.6)' }}>
      <AbsoluteFill style={{ padding: '60px 18px 0' }}><Header /></AbsoluteFill>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, transform: `translateY(${(1 - cardIn) * 100}%)`, display: 'grid', gap: 14, padding: '22px 18px 34px', borderRadius: '28px 28px 0 0', background: '#14162a' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: 30 }}>Your studio</h2>
          <span style={{ width: 40, height: 40, borderRadius: 999, background: 'rgba(255,255,255,0.1)', display: 'grid', placeItems: 'center' }}><X size={18} /></span>
        </div>
        <div style={{ position: 'relative', height: 190, borderRadius: 22, overflow: 'hidden' }}><Cam i={1} t={f} /><span style={{ position: 'absolute', left: 12, top: 12 }}><Chip>Camera check</Chip></span></div>
        <div style={{ height: 48, borderRadius: 999, border: `1px solid ${C.hair}`, background: 'rgba(255,255,255,0.06)', padding: '0 18px', display: 'flex', alignItems: 'center', fontSize: 15, color: typed ? '#fff' : C.muted }}>
          {typed || "What's your live about?"}{typed && typed.length < title.length && <span style={{ width: 2, height: 20, background: C.cyan, marginLeft: 2 }} />}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {interests.map((n) => {
            const on = picked && n === 'Trivia';
            return <span key={n} style={{ padding: '7px 13px', borderRadius: 999, fontSize: 13, fontWeight: 600, background: on ? GRAD : 'rgba(255,255,255,0.07)', color: on ? '#fff' : '#c9cbe0' }}>{n}</span>;
          })}
        </div>
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr 1fr', padding: 4, borderRadius: 999, background: C.bg }}>
          <span style={{ position: 'absolute', top: 4, bottom: 4, left: `calc(4px + ${slide} * (50% - 4px))`, width: 'calc(50% - 4px)', borderRadius: 999, background: isPub ? '#0891b2' : '#7c3aed' }} />
          {[['Friends', Lock, !isPub], ['Public', Globe, isPub]].map(([n, I, on]) => (
            <span key={n} style={{ position: 'relative', height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 14, fontWeight: 600, color: on ? '#fff' : C.muted }}><I size={16} />{n}</span>
          ))}
        </div>
        <p style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: C.muted }}>
          {isPub ? <Globe size={15} color="#22d3ee" /> : <Lock size={15} color="#a78bfa" />}{isPub ? 'Anyone on Bell can find and watch.' : 'Only friends you invite can join. Go public any time.'}
        </p>
        <div style={{ height: 56, borderRadius: 999, background: GRAD, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: 17, fontWeight: 700, transform: `scale(${press})`, boxShadow: '0 12px 40px rgba(124,58,237,0.45)' }}><Radio size={20} />Go live</div>
      </div>
      <Tap x={W * 0.6} y={H - 420} at={S(chip)} />
      <Tap x={W * 0.72} y={H - 190} at={S(pub)} />
      <Tap x={W / 2} y={H - 62} at={S(go)} />
    </AbsoluteFill>
  );
}

// 3. "You're now live": the bell rings twice, rings of light, LIVE
export function GoLiveScreen({ ratio = 1, publicLive = true }) {
  const f = useCurrentFrame();
  const badge = prog(f, 10, 20);
  const words = prog(f, 16, 30);
  const waves = [0, 14, 28].map((d) => ((f - 10 - d) % 44 + 44) % 44 / 44);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(70% 55% at 50% 45%, rgba(124,58,237,0.5), rgba(11,12,20,0.96) 70%)', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'relative', width: 260, height: 260, display: 'grid', placeItems: 'center' }}>
        {f > 10 && waves.map((k, i) => <span key={i} style={{ position: 'absolute', inset: 30, borderRadius: '50%', border: '2px solid rgba(103,232,249,0.8)', transform: `scale(${0.6 + k * 1.3})`, opacity: (1 - k) * 0.7 }} />)}
        <Bell size={240} rings={[0.35, 1.5]} ratio={ratio} />
      </div>
      <span style={{ marginTop: 8, transform: `scale(${0.6 + badge * 0.4})`, opacity: badge }}><LiveBadge scale={1.6} /></span>
      <p style={{ margin: '14px 0 6px', fontFamily: SERIF, fontSize: 42, opacity: words, transform: `translateY(${(1 - words) * 14}px)` }}>You're now live</p>
      <p style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 7, color: '#c9cbe0', fontSize: 14, opacity: words }}>{publicLive ? <><Globe size={15} />Anyone on Bell can watch</> : <><Lock size={15} />Only friends you invite can join</>}</p>
    </AbsoluteFill>
  );
}

export const LIVES = {
  US: [['Friday night trivia', 'Maya', 412, 'Trivia'], ['Late night beats', 'Dre', 288, 'Music'], ['Philly food run', 'Sam', 140, 'Talk'], ['Speedrun Sunday', 'Kai', 96, 'Gaming']],
  NG: [['Afrobeats listening party', 'Tobi', 356, 'Music'], ['Lagos sunset talk', 'Ada', 201, 'Talk'], ['Comedy hour', 'Femi', 120, 'Comedy']],
  JP: [['Tokyo night walk', 'Yuki', 244, 'Talk'], ['Anime watch club', 'Ren', 180, 'Art'], ['Ramen ranking', 'Aoi', 77, 'Talk']],
  BR: [['Samba practice', 'Lia', 190, 'Music'], ['Futebol talk', 'Caio', 133, 'Sports']],
  SE: [['Fika and chill', 'Elsa', 84, 'Talk'], ['Northern lights cam', 'Nils', 61, 'Learning']],
};

// 4. the feed: filters on top, a row of lives per country; a swipe, then a country pick
export function FeedScreen({ t: { swipe = 1.0, open = 3.0, pick = 4.6 } = {}, cardW = 150 }) {
  const f = useCurrentFrame();
  const sw = prog(f, S(swipe), S(swipe) + 20) - prog(f, S(swipe) + 30, S(swipe) + 48) * 0.6;
  const sheet = prog(f, S(open) + 4, S(open) + 14) * (1 - prog(f, S(pick) + 6, S(pick) + 14));
  const picked = f >= S(pick) + 10;
  const rows = picked ? ['NG'] : ['US', 'NG', 'JP', 'BR', 'SE'];
  const rowIn = picked ? prog(f, S(pick) + 10, S(pick) + 22) : 1;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ background: 'radial-gradient(60% 30% at 50% 110%, rgba(124,58,237,0.4), transparent 70%)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 54, padding: '0 16px', display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Header />
          <span style={{ height: 40, padding: '0 16px', borderRadius: 999, background: GRAD, display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700 }}><Radio size={16} />Go live</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[[picked ? <><Flag code="NG" w={18} /> Nigeria</> : 'Country', Globe, picked], ['Interest', Sparkles, false], ['Search', Search, false]].map(([n, I, on], i) => (
            <span key={i} style={{ height: 38, padding: '0 13px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: '#e4e6f2', background: on ? GRAD : 'rgba(20,22,37,0.88)', border: on ? '1px solid transparent' : '1px solid rgba(255,255,255,0.18)' }}>
              <I size={15} />{n}{i < 2 && <ChevronDown size={15} />}
            </span>
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 168, display: 'grid', gap: 18, opacity: rowIn, transform: `translateY(${(1 - rowIn) * 20}px)` }}>
        {rows.map((code, r) => (
          <section key={code}>
            <h3 style={{ margin: '0 16px 8px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 700 }}>
              <Flag code={code} w={24} />{COUNTRY[code]}<small style={{ color: C.muted, fontWeight: 500, fontSize: 13 }}>{LIVES[code].length} live</small>
            </h3>
            <div style={{ display: 'flex', gap: 10, paddingLeft: 16, transform: `translateX(${r === 0 && !picked ? -sw * (cardW + 10) * 1.6 : -Math.max(0, f - 20) * 0.12 * (r % 2 ? 1 : 0)}px)` }}>
              {LIVES[code].map(([title, host, viewers, interest], i) => <LiveCard key={i} i={i + r} title={title} host={host} viewers={viewers} interest={interest} w={cardW} t={f} />)}
            </div>
          </section>
        ))}
      </div>
      {sheet > 0 && (
        <AbsoluteFill style={{ background: `rgba(0,0,0,${0.55 * sheet})` }}>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, transform: `translateY(${(1 - sheet) * 100}%)`, padding: '22px 18px 30px', borderRadius: '28px 28px 0 0', background: '#14162a', display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h2 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: 26 }}>Country</h2><X size={18} /></div>
            <div style={{ height: 46, borderRadius: 999, background: 'rgba(255,255,255,0.06)', border: `1px solid ${C.hair}`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', color: C.muted, fontSize: 14 }}><Search size={16} />Search</div>
            {[['', 'All', 16], ['US', COUNTRY.US, 4], ['NG', COUNTRY.NG, 3], ['JP', COUNTRY.JP, 3], ['BR', COUNTRY.BR, 2], ['SE', COUNTRY.SE, 2]].map(([code, n, c]) => {
              const on = code === 'NG' && f >= S(pick);
              return (
                <div key={n} style={{ height: 46, borderRadius: 14, padding: '0 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 15, fontWeight: 600, background: on ? GRAD : 'rgba(255,255,255,0.04)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{code && <Flag code={code} w={22} />}{n}</span><span style={{ color: on ? '#fff' : C.muted }}>{c}</span>
                </div>
              );
            })}
          </div>
        </AbsoluteFill>
      )}
      <Tap x={300} y={360} at={S(swipe)} />
      <Tap x={60} y={130} at={S(open)} />
      <Tap x={200} y={H - 210} at={S(pick)} />
    </AbsoluteFill>
  );
}

const REACTIONS = [[ThumbsUp, '#6366f1'], [Heart, '#ef4444'], [PartyPopper, '#f59e0b'], [Laugh, '#10b981'], [CircleHelp, '#0ea5e9']];
// floating reactions: [start frame, reaction index, x %]
function Floats({ list, bottom = 150 }) {
  const f = useCurrentFrame();
  return list.map(([at, r, x], i) => {
    const k = (f - at) / 60;
    if (k < 0 || k > 1) return null;
    const [I, col] = REACTIONS[r];
    return (
      <span key={i} style={{ position: 'absolute', right: `${x}%`, bottom: bottom + k * 380, width: 42, height: 42, borderRadius: '50%', background: col, display: 'grid', placeItems: 'center', boxShadow: `0 10px 26px ${col}73`, opacity: k < 0.1 ? k * 10 : 1 - Math.max(0, (k - 0.6) / 0.4), transform: `translateX(${Math.sin(k * 6 + i) * 10}px) scale(${0.7 + Math.min(1, k * 5) * 0.3})`, zIndex: 8 }}>
        <I size={20} color="#fff" />
      </span>
    );
  });
}

// 5. inside a live: chat, reactions, ring the bell, guests come up on stage
export function RoomScreen({ t: { ring = 2.4, stage = 4.2 } = {}, ratio = 1 }) {
  const f = useCurrentFrame();
  const chat = [['Ada', 'hi from Lagos'], ['Kai', 'this is fire'], ['Ren', 'ring the bell!'], ['Maya', 'can I come up?'], ['', 'Maya joined the stage']];
  const shown = chat.filter((_, i) => f >= 8 + i * 22 + (i === 4 ? S(stage) - 80 : 0));
  const floats = Array.from({ length: 22 }, (_, i) => [4 + i * 7 + (i % 3) * 2, i % 5, 6 + ((i * 37) % 20)]);
  const rung = f >= S(ring);
  const bellPop = rung ? interpolate(f - S(ring), [0, 6, 40, 50], [0, 1, 1, 0], clamp) : 0;
  const g1 = prog(f, S(stage), S(stage) + 12); const g2 = prog(f, S(stage) + 16, S(stage) + 28);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Cam i={0} t={f} style={{ background: 'linear-gradient(160deg, #3b1d7a, #0e4f6b)' }} />
      <div style={{ position: 'absolute', left: 12, right: 12, top: 52, display: 'flex', alignItems: 'center', gap: 8, zIndex: 5 }}>
        <span style={{ width: 34, height: 34, borderRadius: '50%', background: GRAD, display: 'grid', placeItems: 'center', fontWeight: 700 }}>M</span>
        <span style={{ fontWeight: 600, fontSize: 14 }}>Maya</span>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 10px', borderRadius: 8, background: '#0891b2', fontSize: 12, fontWeight: 700 }}><Globe size={13} />Public</span>
          <LiveBadge /><Chip><Users size={12} />{412 + Math.floor(f / 3)}</Chip>
        </span>
      </div>
      <div style={{ position: 'absolute', right: 12, top: 100, display: 'grid', gap: 10, zIndex: 4 }}>
        {[[g1, 'Kai', 2], [g2, 'Ada', 3]].map(([k, n, i]) => k > 0 && (
          <div key={n} style={{ position: 'relative', width: 100, height: 132, borderRadius: 16, overflow: 'hidden', transform: `translateX(${(1 - k) * 130}px)`, opacity: k, boxShadow: '0 0 0 2px rgba(255,255,255,0.3)' }}>
            <Cam i={i} t={f} /><em style={{ position: 'absolute', left: 8, bottom: 6, fontStyle: 'normal', fontSize: 12, fontWeight: 700 }}>{n}</em>
          </div>
        ))}
        {g1 > 0 && <span style={{ justifySelf: 'end', opacity: g1 }}><Chip style={{ background: 'rgba(124,58,237,0.8)' }}><Hand size={12} />On stage</Chip></span>}
      </div>
      <div style={{ position: 'absolute', left: 14, right: 124, bottom: 150, display: 'grid', gap: 6, fontSize: 14, zIndex: 3 }}>
        {shown.map(([n, text], i) => <p key={i} style={{ margin: 0, textShadow: '0 1px 3px rgba(0,0,0,0.6)', color: n ? '#fff' : '#a5f3fc', opacity: prog(f, 8 + i * 22, 14 + i * 22) || 1 }}>{n && <b>{n} </b>}{text}</p>)}
      </div>
      <Floats list={floats} />
      {bellPop > 0 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 190, display: 'grid', placeItems: 'center', zIndex: 9, opacity: bellPop }}>
          <Bell size={170} rings={[ring]} ratio={ratio} style={{ transform: `scale(${0.7 + bellPop * 0.3})` }} />
          <span style={{ marginTop: -6, padding: '6px 14px', borderRadius: 999, background: 'rgba(20,22,37,0.9)', fontSize: 14, fontWeight: 700 }}>Maya rang the bell</span>
        </div>
      )}
      <div style={{ position: 'absolute', left: '50%', bottom: 78, transform: 'translateX(-50%)', display: 'flex', gap: 2, padding: 6, borderRadius: 999, background: 'rgba(20,22,37,0.9)', zIndex: 6 }}>
        {REACTIONS.map(([I, col], i) => <span key={i} style={{ width: 42, height: 42, display: 'grid', placeItems: 'center' }}><I size={21} color={col} /></span>)}
        <span style={{ width: 42, height: 42, borderRadius: 999, background: GRAD, display: 'grid', placeItems: 'center', transform: `scale(${rung && f < S(ring) + 6 ? 0.9 : 1})` }}><BellIcon size={21} color="#fff" /></span>
      </div>
      <div style={{ position: 'absolute', left: 14, right: 14, bottom: 22, height: 44, borderRadius: 999, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', padding: '0 16px', color: '#c9cbe0', fontSize: 14, zIndex: 6 }}>Say something</div>
      <Tap x={W / 2 + 130} y={H - 99} at={S(ring)} />
    </AbsoluteFill>
  );
}
