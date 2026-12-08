// Infographic: the data story template (from "Free Infographic Slide
// Templates", CC BY 4.0). Light grey stage, Poppins Bold in plum, a warm
// palette of greens, yellows and red, and every figure drawn as a shape:
// circles that grow, columns that rise, connectors that draw between icons.
import React, { createContext, useContext } from 'react';
import { Img } from 'remotion';
import { POPPINS } from '../fonts';
import { ease, pop, turn } from '../motion';
import Icon from '../Icon';
import { DONE, H, W, at, barShares, buttonLabel, lookKit, partOf, photoStyle, chips, clean, counted, firstName, fs, hasCollab, iconAt, items, runningLabel, steps, up, textAttrs } from './helpers';
import { BrandLogo, CtaButton, Fit } from './parts';

const STAGE = '#eeeeee';
const PLUM = '#592941';
const GREEN = '#498467';
const MINT = '#52b788';
const PALE = '#a8dcc0';
const SUN = '#f6ae2d';
const BUTTER = '#ffc857';
const RED = '#db504a';
const WHITE = '#ffffff';
const CYCLE = [GREEN, SUN, BUTTER, MINT, RED];

export function Background({ width, height, index }) {
  return <div style={{ position: 'absolute', left: 0, top: 0, width, height, background: index === 0 ? MINT : STAGE }} />;
}

function Header({ cue, frame, w = 900, size = 68 }) {
  return (
    <>
      <Fit attrs={textAttrs('headline', 'Headline')} x={0} y={0} w={w} h={170} min={0.45} deps={[cue.title, w]}>
        <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: fs(size), lineHeight: 1.15, color: PLUM, textWrap: 'balance', ...up(frame, 4, 20, 20) }}>{clean(cue.title)}</div>
      </Fit>
      {clean(cue.body) && (
        <Fit attrs={textAttrs('body', 'Text')} x={0} y={180} w={Math.min(w, 640)} h={110} min={0.7} deps={[cue.body]}>
          <div style={{ fontFamily: POPPINS, fontSize: fs(21), lineHeight: 1.45, color: PLUM, ...up(frame, 14, 18, 12) }}>{clean(cue.body)}</div>
        </Fit>
      )}
    </>
  );
}

// A disc that pops in.
// The presenter's look for this slide (accent, corners, photo).
const Look = createContext(lookKit(null, PLUM, 20));

// A disc that pops in; `edit` marks what clicking it customizes, and a photo
// fills it when given.
function Disc({ part, label, cx, cy, d, color, frame, start, ring = false, photo, children, style }) {
  const L = useContext(Look);
  // each circle is its own piece: colour, photo, and corners (which turn it into a rounded square)
  const P = partOf(L, part, label);
  const s = pop(frame, start, 24);
  const fill = P.own || color;
  const img = P.photo || photo;
  return (
    <div {...P.attrs} style={{ position: 'absolute', left: cx - d / 2, top: cy - d / 2, width: d, height: d, borderRadius: L.parts?.[part]?.shape ? P.rad : '50%', overflow: 'hidden', background: fill, color: P.own ? P.onAc : WHITE, boxShadow: ring ? `0 0 0 10px ${STAGE}, 0 0 0 12px ${fill}` : 'none', display: 'grid', placeItems: 'center', scale: String(Math.max(0, s)), ...style }}>
      {img ? <Img src={img} style={photoStyle(P.frame)} /> : children}
    </div>
  );
}

const Label = ({ title, text, frame, start, style }) => (
  <div style={{ ...up(frame, start, 18, 12), ...style }}>
    <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: 28, lineHeight: 1.2, color: PLUM }}>{title}</div>
    {text && <div style={{ fontFamily: POPPINS, fontSize: 19, lineHeight: 1.4, color: PLUM, marginTop: 6 }}>{text}</div>}
  </div>
);

// ---------- kinds ----------

function TitleSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  if (index === 0) {
    const tags = [...new Set([clean(cue.eyebrow), clean(collab?.prospectName), hasCollab(collab) ? `by ${firstName(collab)}` : ''].filter(Boolean))];
    return (
      <>
        <Fit x={0} y={60} w={860} h={330} min={0.4} deps={[cue.title]} align="end">
          <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: fs(104), lineHeight: 1.08, color: WHITE, textWrap: 'balance', ...up(frame, 6, 22, 26) }}>{clean(cue.title)}</div>
        </Fit>
        <div style={{ position: 'absolute', left: 0, top: 420, display: 'flex', flexWrap: 'wrap', gap: 12, width: 860 }}>
          {tags.map((t, i) => <span key={t} style={{ padding: '10px 24px', borderRadius: 999, background: PLUM, color: WHITE, fontFamily: POPPINS, fontWeight: 700, fontSize: 22, ...up(frame, 24 + i * 5, 16, 10) }}>{t}</span>)}
        </div>
        {clean(cue.body) && (
          <Fit x={0} y={510} w={760} h={150} min={0.6} deps={[cue.body]}>
            <div style={{ fontFamily: POPPINS, fontSize: fs(24), lineHeight: 1.45, color: WHITE, ...up(frame, 30, 18, 10) }}>{clean(cue.body)}</div>
          </Fit>
        )}
        <Disc part="picture" label="Big circle" cx={1360} cy={300} d={420} color={L.onAc ? L.ac : BUTTER} photo={L.photo} frame={frame} start={8} />
        <Disc part="circle-2" label="Circle" cx={1160} cy={470} d={240} color={RED} frame={frame} start={16} />
        <Disc part="circle-3" label="Circle" cx={1580} cy={540} d={170} color={GREEN} frame={frame} start={22} />
        {!(L.photo || L.parts.picture?.photo) && <Disc part="circle-4" label="Circle" cx={1360} cy={300} d={190} color={WHITE} frame={frame} start={28}>
          <BrandLogo collab={collab} size={120} bg={WHITE} ink={PLUM} />
        </Disc>}
      </>
    );
  }
  return (
    <>
      <Header cue={cue} frame={frame} w={760} />
      <Disc part="circle-5" label="Circle" cx={1000} cy={460} d={220} color={PALE} frame={frame} start={14} />
      <Disc part="circle-6" label="Big circle" cx={1290} cy={360} d={360} color={L.onAc ? L.ac : SUN} photo={L.photo} frame={frame} start={8}>
        <Icon id={cue.icon || 'Sparkles'} size={150} color="currentColor" strokeWidth={1.6} />
      </Disc>
      <Disc part="circle-7" label="Circle" cx={1580} cy={470} d={200} color={PALE} frame={frame} start={18} />
      {clean(cue.eyebrow) && <Label title={cue.eyebrow} frame={frame} start={30} style={{ position: 'absolute', left: 0, top: 560, width: 700 }} />}
    </>
  );
}

function StatSlide({ cue, frame }) {
  const L = useContext(Look);
  const label = clean(cue.stat?.label);
  const lineT = ease(frame, 36, 22);
  return (
    <>
      <Header cue={cue} frame={frame} w={760} />
      <Disc part="circle-8" label="Circle" cx={1040} cy={410} d={470} color={PALE} frame={frame} start={6} style={{ opacity: 0.55 }} />
      <Disc part="circle-9" label="Number circle" cx={1040} cy={410} d={370} color={L.onAc ? L.ac : MINT} frame={frame} start={10}>
        <div style={{ position: 'relative', width: 300, height: 140 }}>
          <Fit x={0} y={0} w={300} h={140} min={0.3} deps={[cue.stat?.value]} align="center">
            <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: fs(86), color: WHITE, textAlign: 'center', whiteSpace: 'nowrap' }}>{counted(cue.stat, frame, 18, 44)}</div>
          </Fit>
        </div>
      </Disc>
      <Disc part="circle-10" label="Circle" cx={1240} cy={590} d={90} color={SUN} frame={frame} start={20} />
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
        <path d={`M 1215 330 L ${1215 + 60 * lineT} ${330 - 50 * lineT} L ${1275 + 20 * lineT} 280`} stroke={PLUM} strokeWidth={2} fill="none" opacity={lineT} />
      </svg>
      {label && (
        <Fit x={1310} y={250} w={390} h={260} min={0.6} deps={[label]}>
          <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: fs(30), lineHeight: 1.25, color: PLUM, ...up(frame, 44, 18, 10) }}>{label}</div>
        </Fit>
      )}
    </>
  );
}

function FlowSlide({ cue, frame }) {
  const L = useContext(Look);
  const list = steps(cue).slice(0, 5);
  const n = Math.max(list.length, 1);
  const cw = W / n;
  const cy = 390;
  const d = Math.min(170, cw - 70);
  return (
    <>
      <Header cue={cue} frame={frame} w={1100} size={62} />
      {list.map((s, i) => {
        const st = at(i, n, 12, 24, 9);
        const cx = i * cw + cw / 2;
        const lt = ease(frame, st + 12, 18);
        return (
          <React.Fragment key={i}>
            {i < n - 1 && <div style={{ position: 'absolute', left: cx + d / 2 + 14, top: cy, width: (cw - d - 28) * lt, height: 2, background: PLUM }} />}
            <Disc part={`step-${i + 1}`} label={`Step ${i + 1} circle`} cx={cx} cy={cy} d={d} color={L.onAc ? L.ac : MINT} frame={frame} start={st} ring>
              <Icon id={iconAt(cue.stepIcons, i, 'Check')} size={Math.round(d * 0.46)} color="currentColor" strokeWidth={1.8} />
            </Disc>
            <div style={{ position: 'absolute', left: i * cw + 14, top: cy + d / 2 + 30, width: cw - 28, height: H - cy - d / 2 - 30 }}>
              <Fit x={0} y={0} w={cw - 28} h={H - cy - d / 2 - 30} min={0.55} deps={[s, cw]}>
                <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: fs(28), lineHeight: 1.22, color: PLUM, textAlign: 'center', ...up(frame, st + 8, 18, 12) }}>{s}</div>
              </Fit>
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
}

function BarsSlide({ cue, frame }) {
  const L = useContext(Look);
  const list = items(cue).slice(0, 6);
  const shares = barShares(list);
  const n = Math.max(list.length, 1);
  const x0 = n <= 3 ? 640 : 0;
  const gap = 28;
  const cw = Math.min(300, (W - x0 - gap * (n - 1)) / n);
  const total = cw * n + gap * (n - 1);
  const left = x0 + (W - x0 - total) / 2;
  const base = 590;
  const top = n <= 3 ? 40 : 250;
  return (
    <>
      <Header cue={cue} frame={frame} w={n <= 3 ? 600 : 1100} size={n <= 3 ? 60 : 64} />
      <div style={{ position: 'absolute', left: x0, top: base, width: W - x0, height: 18, borderRadius: 10, background: WHITE, scale: `${ease(frame, 4, 24)} 1`, transformOrigin: 'left' }} />
      {list.map((b, i) => {
        const st = at(i, n, 10, 30, 7);
        const full = Math.max(150, shares[i] * (base - top));
        const hgt = full * ease(frame, st, 30);
        const color = L.onAc ? L.ac : b.accent ? RED : CYCLE[i % CYCLE.length];
        const x = left + i * (cw + gap);
        return (
          <React.Fragment key={i}>
            <div {...partOf(L, `bar-${i + 1}`, `${clean(b.label) || `Bar ${i + 1}`} bar`, 'color shape').attrs} style={{ position: 'absolute', left: x, top: base - hgt, width: cw, height: hgt, borderRadius: partOf(L, `bar-${i + 1}`).rad, background: partOf(L, `bar-${i + 1}`).own || color, opacity: L.onAc && !b.accent && list.some((z) => z.accent) ? 0.55 : 1, overflow: 'hidden' }}>
              <div style={{ position: 'absolute', left: 24, right: 16, bottom: 18, color: WHITE, opacity: ease(frame, st + 18, 14) }}>
                <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: 46, lineHeight: 1.1, whiteSpace: 'nowrap' }}>{clean(b.display) || b.value}</div>
                {clean(b.badge) && <div style={{ fontFamily: POPPINS, fontSize: 18, lineHeight: 1.3, marginTop: 4 }}>{b.badge}</div>}
              </div>
            </div>
            <div style={{ position: 'absolute', left: x, top: base + 34, width: cw, fontFamily: POPPINS, fontWeight: 700, fontSize: 26, color: PLUM, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: ease(frame, st + 10, 16) }}>{clean(b.label)}</div>
          </React.Fragment>
        );
      })}
    </>
  );
}

function OrbitSlide({ cue, collab, frame }) {
  const L = useContext(Look);
  const list = chips(cue).slice(0, 6);
  const n = Math.max(list.length, 1);
  const x0 = 640;
  const cw = (W - x0) / n;
  const hub = { x: x0 + (W - x0) / 2, y: 150 };
  const rowY = 420;
  const d = Math.min(120, cw - 40);
  const bob = (i) => Math.sin((turn(frame) * 4 + i / n) * Math.PI * 2) * 5;
  return (
    <>
      <Header cue={cue} frame={frame} w={580} size={60} />
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden="true">
        {list.map((_, i) => {
          const cx = x0 + i * cw + cw / 2;
          const t = ease(frame, at(i, n, 16, 20, 6), 20);
          const midY = (hub.y + rowY) / 2 + 10;
          return <path key={i} d={`M ${hub.x} ${hub.y + 80} L ${hub.x} ${midY} L ${cx} ${midY} L ${cx} ${rowY - d / 2 - 14}`} stroke={PLUM} strokeWidth={2} fill="none" pathLength={1} strokeDasharray={`${t} 1`} />;
        })}
      </svg>
      <Disc part="hub" label="Logo circle" cx={hub.x} cy={hub.y} d={150} color={L.onAc ? L.ac : SUN} frame={frame} start={4}>
        <BrandLogo collab={collab} size={100} bg={WHITE} ink={PLUM} />
      </Disc>
      {list.map((c, i) => {
        const cx = x0 + i * cw + cw / 2;
        const st = at(i, n, 22, 20, 6);
        return (
          <React.Fragment key={i}>
            <Disc part={`chip-${i + 1}`} label={`${c} circle`} cx={cx} cy={rowY + (frame > DONE ? bob(i) : 0)} d={d} color={CYCLE[(i + 1) % CYCLE.length]} frame={frame} start={st}>
              <Icon id={iconAt(cue.chipIcons, i, 'Link')} size={Math.round(d * 0.42)} color="currentColor" strokeWidth={1.8} />
            </Disc>
            <div style={{ position: 'absolute', left: x0 + i * cw + 6, top: rowY + d / 2 + 24, width: cw - 12, fontFamily: POPPINS, fontWeight: 700, fontSize: 22, lineHeight: 1.25, color: PLUM, textAlign: 'center', ...up(frame, st + 8, 16, 10) }}>{c}</div>
          </React.Fragment>
        );
      })}
    </>
  );
}

function CtaSlide({ cue, collab, frame }) {
  const L = useContext(Look);
  const tags = [runningLabel(collab, ''), hasCollab(collab) ? `${firstName(collab)} for ${clean(collab.prospectName)}` : ''].filter(Boolean);
  return (
    <>
      <Disc part="circle-11" label="Circle" cx={-40} cy={60} d={300} color={BUTTER} frame={frame} start={4} />
      <Disc part="circle-12" label="Circle" cx={1720} cy={620} d={340} color={MINT} frame={frame} start={8} />
      <Disc part="circle-13" label="Circle" cx={1580} cy={90} d={110} color={RED} frame={frame} start={14} />
      <Fit x={200} y={60} w={1300} h={260} min={0.4} deps={[cue.title]} align="end">
        <div style={{ fontFamily: POPPINS, fontWeight: 700, fontSize: fs(92), lineHeight: 1.12, color: PLUM, textAlign: 'center', textWrap: 'balance', ...up(frame, 10, 22, 24) }}>{clean(cue.title)}</div>
      </Fit>
      {clean(cue.body) && (
        <Fit x={300} y={340} w={1100} h={110} min={0.6} deps={[cue.body]}>
          <div style={{ fontFamily: POPPINS, fontSize: fs(24), lineHeight: 1.45, color: PLUM, textAlign: 'center', ...up(frame, 22, 18, 12) }}>{clean(cue.body)}</div>
        </Fit>
      )}
      <CtaButton label={buttonLabel(cue)} frame={frame} L={L} x={W / 2 - 190} y={496} start={26} bg={L.ac} ink={L.onAc || WHITE} radius={L.rad === 20 ? 999 : L.rad} font={POPPINS} size={28} weight={700} halo={BUTTER} />
      <div style={{ position: 'absolute', left: 0, width: W, top: 612, display: 'flex', justifyContent: 'center', gap: 16 }}>
        {tags.map((t, i) => <span key={t} style={{ padding: '12px 28px', borderRadius: 999, background: WHITE, color: PLUM, fontFamily: POPPINS, fontWeight: 700, fontSize: 22, ...up(frame, 32 + i * 6, 16, 10) }}>{t}</span>)}
      </div>
    </>
  );
}

const KINDS = { title: TitleSlide, stat: StatSlide, flow: FlowSlide, bars: BarsSlide, orbit: OrbitSlide, cta: CtaSlide };

export function Content({ cue, kind, collab, index = 0, total = 1, frame = 0 }) {
  const K = KINDS[kind] || TitleSlide;
  return (
    <div data-template="infographic" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, color: PLUM, fontFamily: POPPINS }}>
      <Look.Provider value={lookKit(cue?.look, PLUM, 20)}>
        <K cue={cue || {}} index={index} total={total} collab={collab} frame={frame} />
      </Look.Provider>
    </div>
  );
}
