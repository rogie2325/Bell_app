// Voice: the analytics report template (from "Voice of Customer Report
// Template", CC BY 4.0). Black stage, Inter Semi Bold headlines with tight
// tracking, quiet grey capitals, white report panels with black bars, a ring of
// pastel segments and the pastel rainbow rule along the foot of every slide.
import React, { createContext, useContext } from 'react';
import { INTER } from '../fonts';
import { ease, turn } from '../motion';
import Icon from '../Icon';
import { DONE, H, W, at, barShares, buttonLabel, lookKit, onColor, partOf, chips, clean, counted, firstName, fs, hasCollab, iconAt, items, steps, up, textAttrs } from './helpers';
import { BrandLogo, CtaButton, Fit, Photo } from './parts';

// The presenter's look for this slide (accent, corners, photo).
const Look = createContext(lookKit(null, '#ffffff', 999));

const BLACK = '#000000';
const WHITE = '#ffffff';
const MUTED = '#bcc0c5';
const DIM = '#73777c';
const PASTEL = ['#ff929f', '#ffac92', '#ffd392', '#92ffb0', '#92f2ff', '#92caff', '#a192ff', '#dc92ff'];
const DEEP = ['#d53f52', '#e3663f', '#b5841c', '#2b9d52', '#29b9cd', '#3a7fd0', '#6351d3', '#a43fc9'];
const CAPS = { fontFamily: INTER, fontWeight: 500, fontSize: 24, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED };
const PANEL = 1180; // the white report panel starts here

export function Background({ width, height }) {
  return <div style={{ position: 'absolute', left: 0, top: 0, width, height, background: BLACK }} />;
}

// The pastel rule: grey, then the spectrum, drawn left to right.
function Spectrum({ frame, x = 0, w = W, y = H - 10 }) {
  const stops = [MUTED, MUTED, ...PASTEL];
  const seg = 100 / stops.length;
  const grad = stops.map((c, i) => `${c} ${i * seg}% ${(i + 1) * seg}%`).join(', ');
  return <div style={{ position: 'absolute', left: x, top: y, width: w * ease(frame, 10, 50), height: 10, borderRadius: 10, background: `linear-gradient(90deg, ${grad})`, backgroundSize: `${w}px 10px` }} />;
}

function Headline({ part = 'headline', text, x, y, w, h, size = 64, frame, start = 6, color = WHITE }) {
  return (
    <Fit attrs={textAttrs(part, 'Headline')} x={x} y={y} w={w} h={h} min={0.42} deps={[text, w, h]}>
      <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: fs(size), lineHeight: 1.08, letterSpacing: '-0.025em', color, textWrap: 'balance', ...up(frame, start, 22, 24) }}>{clean(text)}</div>
    </Fit>
  );
}

function Body({ part = 'body', text, x, y, w, h, frame, size = 27, start = 18, color = WHITE }) {
  if (!clean(text)) return null;
  return (
    <Fit attrs={textAttrs(part, 'Text')} x={x} y={y} w={w} h={h} min={0.6} deps={[text]}>
      <div style={{ fontFamily: INTER, fontSize: fs(size), lineHeight: 1.32, letterSpacing: '-0.01em', color, ...up(frame, start, 20, 14) }}>{clean(text)}</div>
    </Fit>
  );
}

// "Rank 1" style white pill carrying the eyebrow.
function Pill({ text, icon, frame, x = 0, y = 0 }) {
  const L = useContext(Look);
  const P = partOf(L, 'label', 'Label pill', 'color shape');
  if (!clean(text)) return null;
  return (
    <div {...P.attrs} style={{ position: 'absolute', left: x, top: y, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '9px 22px', borderRadius: P.rad, background: P.ac, color: P.onAc || BLACK, fontFamily: INTER, fontWeight: 600, fontSize: 28, letterSpacing: '-0.01em', whiteSpace: 'nowrap', maxWidth: 1000, overflow: 'hidden', ...up(frame, 2, 18, 14) }}>
      {icon && <Icon id={icon} size={24} color="currentColor" />}{text}
    </div>
  );
}

// The white report panel on the right.
function Panel({ frame, children }) {
  const P = partOf(useContext(Look), 'panel', 'Report panel', 'color shape');
  const t = ease(frame, 4, 26);
  return (
    <div {...P.attrs} style={{ position: 'absolute', left: PANEL, top: -40, width: W - PANEL + 110, height: H + 40, background: P.own || WHITE, borderRadius: P.rad === 999 ? 0 : P.rad, translate: `${(1 - t) * 120}px 0px`, opacity: t }}>
      {children}
    </div>
  );
}

// A ring of pastel arcs that turns slowly once the slide has settled.
function Ring({ cx, cy, r, frame, width = 6, children }) {
  const t = ease(frame, 6, 44);
  const spin = turn(frame) * 360;
  const n = PASTEL.length;
  return (
    <>
      <svg width={r * 2 + 40} height={r * 2 + 40} style={{ position: 'absolute', left: cx - r - 20, top: cy - r - 20, overflow: 'visible', rotate: `${spin - 90}deg` }} aria-hidden="true">
        {PASTEL.map((c, i) => {
          const len = (2 * Math.PI * r) / n;
          return (
            <circle key={c} cx={r + 20} cy={r + 20} r={r} fill="none" stroke={c} strokeWidth={width}
              strokeDasharray={`${Math.max(0, len * t - 4)} ${2 * Math.PI * r}`} strokeDashoffset={-i * len} />
          );
        })}
      </svg>
      {children}
    </>
  );
}

// ---------- kinds ----------

function TitleSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  if (index === 0) {
    return (
      <>
        <div style={{ position: 'absolute', left: 0, top: 40, ...CAPS, fontSize: 26, ...up(frame, 2, 16, 10) }}>{clean(cue.eyebrow) || 'Product'}</div>
        <Headline text={cue.title} x={0} y={88} w={1560} h={330} size={128} frame={frame} />
        <Body text={cue.body} x={0} y={438} w={1100} h={120} frame={frame} color={MUTED} />
        {hasCollab(collab) && <div style={{ position: 'absolute', left: 0, top: 580, ...CAPS, fontSize: 22, letterSpacing: '0.02em', textTransform: 'none', opacity: ease(frame, 30, 16) }}>Produced by {firstName(collab)} for {clean(collab.prospectName)}</div>}
        <Spectrum frame={frame} />
      </>
    );
  }
  return (
    <>
      <Pill text={cue.eyebrow} icon={cue.icon} frame={frame} />
      <Headline text={cue.title} x={0} y={92} w={1020} h={260} frame={frame} />
      <Body text={cue.body} x={0} y={380} w={980} h={260} frame={frame} />
      <Ring cx={1420} cy={330} r={230} frame={frame}>
        {(() => { const C = partOf(L, 'picture', 'Center circle'); return (C.photo || L.photo)
          ? <Photo src={C.photo || L.photo} fit={C.frame} x={1420 - 200} y={330 - 200} w={400} h={400} radius={L.parts.picture?.shape ? C.rad : '50%'} frame={frame} start={16} attrs={C.attrs} />
          : (
            <span {...C.attrs} style={{ position: 'absolute', left: 1420 - 70, top: 330 - 70, width: 140, height: 140, borderRadius: L.parts.picture?.shape ? C.rad : '50%', background: C.own || WHITE, color: C.own ? C.onAc : BLACK, display: 'grid', placeItems: 'center', scale: String(ease(frame, 22, 20)) }}>
              <Icon id={cue.icon || 'Sparkles'} size={64} color="currentColor" strokeWidth={1.6} />
            </span>
          ); })()}
      </Ring>
      <Spectrum frame={frame} />
    </>
  );
}

function FlowSlide({ cue, frame }) {
  const L = useContext(Look);
  const list = steps(cue).slice(0, 5);
  const n = Math.max(list.length, 1);
  const cw = W / n;
  const lineT = ease(frame, 18, 40);
  return (
    <>
      <Headline text={cue.title} x={0} y={10} w={1300} h={150} size={72} frame={frame} />
      <div style={{ position: 'absolute', left: 40, top: 316, width: (cw * (n - 1)) * lineT, height: 2, background: DIM }} />
      {list.map((s, i) => {
        const st = at(i, n, 12, 20, 9);
        const S = partOf(L, `step-${i + 1}`, `Step ${i + 1} circle`, 'color shape');
        return (
          <div key={i} style={{ position: 'absolute', left: i * cw, top: 276, width: cw - 40 }}>
            <span {...S.attrs} style={{ width: 80, height: 80, borderRadius: L.parts[`step-${i + 1}`]?.shape ? S.rad : '50%', background: S.own || (L.onAc ? L.ac : PASTEL[(i * 2) % PASTEL.length]), display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 600, fontSize: 44, color: S.own ? S.onAc : L.onAc || DEEP[(i * 2) % DEEP.length], scale: String(ease(frame, st, 18)) }}>{i + 1}</span>
            <div style={{ position: 'relative', height: 280, marginTop: 34 }}>
              <Fit x={0} y={0} w={cw - 40} h={280} min={0.5} deps={[s, cw]}>
                <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: fs(46), lineHeight: 1.12, letterSpacing: '-0.02em', color: WHITE, ...up(frame, st + 6, 18, 14) }}>{s}</div>
              </Fit>
            </div>
          </div>
        );
      })}
      {clean(cue.body) && <Body text={cue.body} x={0} y={170} w={1200} h={70} frame={frame} size={26} color={MUTED} />}
      <Spectrum frame={frame} />
    </>
  );
}

function StatSlide({ cue, frame }) {
  const label = clean(cue.stat?.label);
  return (
    <>
      <Pill text={cue.eyebrow} icon={cue.icon} frame={frame} />
      <Headline text={cue.title} x={0} y={92} w={1080} h={250} frame={frame} />
      <Body text={cue.body} x={0} y={370} w={1060} h={270} frame={frame} />
      <Panel frame={frame}>
        <div style={{ position: 'absolute', left: 64, top: 100, ...CAPS, color: BLACK }}>Insights</div>
        <Fit x={64} y={150} w={W - PANEL - 100} h={240} min={0.35} deps={[cue.stat?.value]} align="end">
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: fs(120), letterSpacing: '-0.04em', lineHeight: 1, color: BLACK, whiteSpace: 'nowrap' }}>{counted(cue.stat, frame, 14, 46)}</div>
        </Fit>
        {label && (
          <Fit x={64} y={410} w={W - PANEL - 100} h={190} min={0.6} deps={[label]}>
            <div style={{ fontFamily: INTER, fontWeight: 500, fontSize: fs(26), lineHeight: 1.3, color: BLACK, ...up(frame, 38, 18, 10) }}>{label}</div>
          </Fit>
        )}
      </Panel>
    </>
  );
}

function BarsSlide({ cue, frame }) {
  const L = useContext(Look);
  // a custom colour only replaces black bars when it still reads on the white panel
  const bar = L.onAc && onColor(L.ac) === '#ffffff' ? L.ac : BLACK;
  const list = items(cue).slice(0, 6);
  const shares = barShares(list);
  const n = Math.max(list.length, 1);
  const rowH = Math.min(100, 470 / n);
  const maxW = W - PANEL - 110;
  return (
    <>
      <Pill text={cue.eyebrow} icon={cue.icon} frame={frame} />
      <Headline text={cue.title} x={0} y={92} w={1080} h={250} frame={frame} />
      <Body text={cue.body} x={0} y={370} w={1060} h={270} frame={frame} />
      <Panel frame={frame}>
        <div style={{ position: 'absolute', left: 64, top: 100, ...CAPS, color: BLACK }}>Breakdown</div>
        {list.map((b, i) => {
          const st = at(i, n, 16, 26, 6);
          const bw = Math.max(10, shares[i] * maxW) * ease(frame, st, 26);
          return (
            <div key={i} style={{ position: 'absolute', left: 64, top: 156 + i * rowH, width: maxW }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 30 }}>
                <span style={{ flex: 1, fontFamily: INTER, fontWeight: 600, fontSize: 22, letterSpacing: '-0.01em', color: BLACK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{clean(b.label)}</span>
                {(b.accent || clean(b.badge)) && (
                  <span style={{ padding: '4px 12px', borderRadius: 999, background: PASTEL[3], fontFamily: INTER, fontWeight: 500, fontSize: 15, letterSpacing: '0.06em', textTransform: 'uppercase', color: BLACK, whiteSpace: 'nowrap', opacity: ease(frame, st + 18, 14) }}>{clean(b.badge) || 'Top'}</span>
                )}
                <span style={{ fontFamily: INTER, fontWeight: 500, fontSize: 20, color: BLACK, whiteSpace: 'nowrap', opacity: ease(frame, st + 14, 14) }}>{clean(b.display) || b.value}</span>
              </div>
              {(() => { const B = partOf(L, `bar-${i + 1}`, `${clean(b.label) || `Bar ${i + 1}`} bar`, 'color shape'); return (
                <div {...B.attrs} style={{ width: bw, height: Math.min(40, rowH - 46), background: B.own || bar, borderRadius: L.parts[`bar-${i + 1}`]?.shape ? Math.min(B.rad, 20) : L.rad === 999 ? 0 : Math.min(L.rad, 12), marginTop: 6 }} />
              ); })()}
            </div>
          );
        })}
      </Panel>
    </>
  );
}

function OrbitSlide({ cue, collab, frame }) {
  const L = useContext(Look);
  const list = chips(cue).slice(0, 8);
  const cx = 1240;
  const cy = 330;
  const r = 230;
  const n = Math.max(list.length, 1);
  return (
    <>
      <Ring cx={cx} cy={cy} r={r} frame={frame} width={5}>
        <div style={{ position: 'absolute', left: cx - 150, top: cy - 90, width: 300, textAlign: 'center', opacity: ease(frame, 16, 20) }}>
          <BrandLogo collab={collab} size={86} bg={WHITE} ink={BLACK} style={{ margin: '0 auto 14px' }} />
          <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 34, letterSpacing: '-0.02em', color: WHITE, lineHeight: 1.06, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{clean(collab?.sellerName) || clean(cue.eyebrow) || 'Your stack'}</div>
        </div>
      </Ring>
      {list.map((c, i) => {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        const x = cx + r * Math.cos(a);
        const y = cy + r * Math.sin(a);
        const st = at(i, n, 20, 16, 5);
        const right = Math.cos(a) >= -0.01;
        return (
          <React.Fragment key={i}>
            <span {...partOf(L, `chip-${i + 1}`, `${c} circle`, 'color').attrs} style={{ position: 'absolute', left: x - 36, top: y - 36, width: 72, height: 72, borderRadius: '50%', background: partOf(L, `chip-${i + 1}`).own || BLACK, boxShadow: `inset 0 0 0 2.5px ${MUTED}`, display: 'grid', placeItems: 'center', scale: String(ease(frame, st, 16)) }}>
              <span style={{ width: 52, height: 52, borderRadius: '50%', background: WHITE, display: 'grid', placeItems: 'center' }}>
                <Icon id={iconAt(cue.chipIcons, i, 'Link')} size={26} color={BLACK} />
              </span>
            </span>
            <span style={{
              position: 'absolute', fontFamily: INTER, fontWeight: 600, fontSize: 23, lineHeight: 1.12, letterSpacing: '-0.01em', color: MUTED, opacity: ease(frame, st + 6, 14),
              // labels sit beside side nodes, above the top node and below the bottom one
              ...(Math.abs(Math.cos(a)) < 0.3
                ? { left: x - 120, width: 240, textAlign: 'center', ...(Math.sin(a) < 0 ? { top: y - 48, translate: '0 -100%' } : { top: y + 48 }) }
                : { top: y, translate: '0 -50%', ...(right ? { left: x + 48, width: Math.min(210, W - x - 48) } : { right: W - x + 48, width: 210, textAlign: 'right' }) }),
            }}>{c}</span>
          </React.Fragment>
        );
      })}
      <div style={{ position: 'absolute', left: 0, top: 110, ...CAPS, color: DIM, ...up(frame, 4, 16, 10) }}>{clean(cue.eyebrow) || 'Connected'}</div>
      <Headline text={cue.title} x={0} y={160} w={700} h={250} frame={frame} />
      <Body text={cue.body} x={0} y={430} w={680} h={200} frame={frame} />
      <Spectrum frame={frame} x={0} w={700} />
    </>
  );
}

function CtaSlide({ cue, collab, frame }) {
  const L = useContext(Look);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, top: 40, ...CAPS, fontSize: 26, ...up(frame, 2, 16, 10) }}>{clean(cue.eyebrow) || 'Next step'}</div>
      <Headline text={cue.title} x={0} y={88} w={1160} h={280} size={104} frame={frame} />
      <Body text={cue.body} x={0} y={390} w={1000} h={110} frame={frame} color={MUTED} />
      <CtaButton label={buttonLabel(cue)} frame={frame} L={L} x={0} y={520} start={24} bg={L.ac} ink={L.onAc || BLACK} radius={L.rad} font={INTER} size={28} halo={PASTEL[5]} />
      <Ring cx={1460} cy={300} r={200} frame={frame} width={6}>
        {(() => { const C = partOf(L, 'picture', 'Center circle', 'photo'); return (C.photo || L.photo)
          ? <Photo src={C.photo || L.photo} fit={C.frame} x={1460 - 170} y={300 - 170} w={340} h={340} radius="50%" frame={frame} start={16} attrs={C.attrs} />
          : <span {...C.attrs} style={{ position: 'absolute', left: 1460 - 66, top: 300 - 66, borderRadius: '50%', scale: String(ease(frame, 20, 20)) }}><BrandLogo collab={collab} size={132} bg={WHITE} ink={BLACK} /></span>; })()}
      </Ring>
      {hasCollab(collab) && (
        <div style={{ position: 'absolute', left: 1260, top: 560, width: 400, justifyContent: 'center', display: 'flex', alignItems: 'center', gap: 16, opacity: ease(frame, 34, 18) }}>
          <BrandLogo collab={collab} size={52} bg={WHITE} ink={BLACK} />
          <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 28, color: WHITE, letterSpacing: '-0.01em' }}>{firstName(collab)} <span style={{ color: DIM }}>for</span> {clean(collab.prospectName)}</span>
        </div>
      )}
      <Spectrum frame={frame} />
    </>
  );
}

const KINDS = { title: TitleSlide, stat: StatSlide, flow: FlowSlide, bars: BarsSlide, orbit: OrbitSlide, cta: CtaSlide };

export function Content({ cue, kind, collab, index = 0, total = 1, frame = 0 }) {
  const K = KINDS[kind] || TitleSlide;
  return (
    <div data-template="voice" data-done={DONE} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, color: WHITE, fontFamily: INTER }}>
      <Look.Provider value={lookKit(cue?.look, WHITE, 999)}>
        <K cue={cue || {}} index={index} total={total} collab={collab} frame={frame} />
      </Look.Provider>
    </div>
  );
}
