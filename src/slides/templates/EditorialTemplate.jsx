// Editorial: the creative proposal template (from "Editorial Proposal Deck",
// CC BY 4.0). Instrument Serif headlines at 100px with tight leading, Roboto
// Condensed for everything else, warm stone tiles with 32px corners standing in
// for photography, and a quiet running head. Motion is gentle: tiles settle
// from a slight tilt, text rises, numbers count.
import React, { createContext, useContext } from 'react';
import { Img } from 'remotion';
import { rgba } from '../color';
import { CONDENSED, SERIF } from '../fonts';
import { ease, turn } from '../motion';
import Icon from '../Icon';
import { H, W, at, barShares, buttonLabel, lookKit, partOf, photoStyle, chips, clean, counted, firstName, fs, hasCollab, iconAt, items, pad2, runningLabel, steps, up, textAttrs } from './helpers';
import { BrandLogo, CtaButton, Fit } from './parts';

const PAPER = '#f5f5f3';
const WHITE = '#ffffff';
const INK = '#171717';
const TILE = 'rgba(134, 128, 105, 0.2)';
const TILE_DEEP = 'rgba(134, 128, 105, 0.42)';
const STONES = ['#cecbc0', '#d7d5cc', '#e4e3dd', '#e0ded7'];
const SMALL = { fontFamily: CONDENSED, fontWeight: 400, fontSize: 22, color: 'inherit' };
const TOP = 64; // content starts under the running head

const paperKind = (kind, index) => index === 0 || kind === 'cta';

export function Background({ width, height, kind, index }) {
  return <div style={{ position: 'absolute', left: 0, top: 0, width, height, background: paperKind(kind, index) ? PAPER : WHITE }} />;
}

// The presenter's look for this slide (accent, corners, photo).
const Look = createContext(lookKit(null, INK, 32));
// Stone tint, or the presenter's colour washed out to the same strength.
const tint = (L, deep) => (L.onAc ? rgba(L.ac, deep ? 0.4 : 0.18) : deep ? TILE_DEEP : TILE);

// A stone tile that settles from a small tilt. Each tile is its own piece:
// clicking it in the studio sets its own photo, colour or corners (`part`).
// `photo` is the slide-wide photo for the tile that hosts it.
function Tile({ part, label, x, y, w, h, frame, start = 6, tilt = 4, rot = 0, color, deep = false, photo = null, children, style }) {
  const L = useContext(Look);
  const P = partOf(L, part, label);
  const t = ease(frame, start, 30);
  const push = 1.08 - 0.08 * ease(frame, start, 80);
  const img = P.photo || photo;
  return (
    <div {...P.attrs} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: P.rad, background: P.own || color || tint(L, deep), color: P.own ? P.onAc : INK, overflow: 'hidden', opacity: t, rotate: `${rot + (1 - t) * tilt}deg`, translate: `0px ${(1 - t) * 30}px`, ...style }}>
      {img ? <Img src={img} style={photoStyle(P.frame, push)} /> : children}
    </div>
  );
}

function RunningHead({ collab, index, frame }) {
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: W, display: 'flex', justifyContent: 'space-between', ...SMALL, opacity: ease(frame, 0, 18) }}>
      <span>{runningLabel(collab)} Proposal</span>
      <span>/ {pad2(index + 1)}</span>
    </div>
  );
}

function Headline({ part = 'headline', text, x, y, w, h, size = 100, frame, align = 'start', start = 6 }) {
  return (
    <Fit attrs={textAttrs(part, 'Headline')} x={x} y={y} w={w} h={h} min={0.4} deps={[text, w, h]} align={align}>
      <div style={{ fontFamily: SERIF, fontSize: fs(size), lineHeight: 1, letterSpacing: '-0.005em', color: INK, textWrap: 'balance', ...up(frame, start, 26, 30) }}>{clean(text)}</div>
    </Fit>
  );
}

function Body({ part = 'body', text, x, y, w, h, frame, size = 26, start = 20, align = 'end' }) {
  if (!clean(text)) return null;
  return (
    <Fit attrs={textAttrs(part, 'Text')} x={x} y={y} w={w} h={h} min={0.6} deps={[text]} align={align}>
      <div style={{ fontFamily: CONDENSED, fontSize: fs(size), lineHeight: 1.35, color: INK, ...up(frame, start, 20, 14) }}>{clean(text)}</div>
    </Fit>
  );
}

// The cover's stack of stones, with the presenter's logo on the largest.
function Stones({ collab, frame, x = 0, y = TOP, logo = true }) {
  const L = useContext(Look);
  return (
    <>
      <Tile part="stone-1" label="Small tile" x={x + 40} y={y + 30} w={170} h={176} rot={-23} tilt={-12} color={STONES[0]} frame={frame} start={4} />
      <Tile part="stone-2" label="Main tile" x={x + 120} y={y + 120} w={340} h={356} rot={-5} tilt={8} color={L.onAc ? null : STONES[1]} deep photo={L.photo || ''} frame={frame} start={8} style={{ display: 'grid', placeItems: 'center' }}>
        {logo && <span style={{ rotate: '5deg', opacity: ease(frame, 30, 20) }}><BrandLogo collab={collab} size={120} bg={WHITE} ink={INK} radius={28} /></span>}
      </Tile>
      <Tile part="stone-3" label="Corner tile" x={x + 420} y={y + 410} w={150} h={156} rot={-23} tilt={14} color={STONES[2]} frame={frame} start={12} />
    </>
  );
}

// ---------- kinds ----------

function TitleSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  if (index === 0) {
    return (
      <>
        <Stones collab={collab} frame={frame} />
        <Headline text={cue.title} x={760} y={TOP + 120} w={900} h={340} size={112} frame={frame} start={10} />
        <Body text={cue.body || cue.eyebrow} x={760} y={540} w={720} h={130} frame={frame} />
      </>
    );
  }
  return (
    <>
      {clean(cue.eyebrow) && <div style={{ position: 'absolute', left: 0, top: TOP + 18, ...SMALL, opacity: ease(frame, 4, 16) }}>{cue.eyebrow}</div>}
      <Headline text={cue.title} x={0} y={TOP + 64} w={640} h={360} frame={frame} />
      <Body text={cue.body} x={0} y={490} w={560} h={180} frame={frame} />
      <Tile part="picture" label="Picture tile" x={700} y={TOP} w={1000} h={H - TOP} frame={frame} start={4} photo={L.photo || ''} style={{ display: 'grid', placeItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40, opacity: ease(frame, 24, 24) }}>
          <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 260, lineHeight: 1, color: 'inherit', opacity: 0.18 }}>{pad2(index + 1)}</span>
          <Icon id={cue.icon || 'Sparkles'} size={120} color="currentColor" strokeWidth={1.1} style={{ opacity: 0.55 }} />
        </div>
      </Tile>
    </>
  );
}

function FlowSlide({ cue, frame }) {
  const list = steps(cue).slice(0, 5);
  const n = Math.max(list.length, 1);
  const x0 = n >= 4 ? 0 : 460;
  const gap = 24;
  const cw = (W - x0 - gap * (n - 1)) / n;
  const tileTop = n >= 4 ? 300 : TOP;
  const tileH = n >= 4 ? 250 : 430;
  return (
    <>
      <Headline text={cue.title} x={0} y={TOP + 4} w={n >= 4 ? 900 : 420} h={n >= 4 ? 200 : 380} frame={frame} />
      {n < 4 && <Body text={cue.body} x={0} y={470} w={400} h={200} frame={frame} size={22} />}
      {n >= 4 && <Body text={cue.body} x={1000} y={TOP + 10} w={700} h={190} frame={frame} align="start" />}
      {list.map((s, i) => {
        const st = at(i, n, 8, 26, 7);
        return (
          <React.Fragment key={i}>
            <Tile part={`step-${i + 1}`} label={`Step ${i + 1} tile`} x={x0 + i * (cw + gap)} y={tileTop} w={cw} h={tileH} frame={frame} start={st} tilt={2}>
              <span style={{ position: 'absolute', left: 26, bottom: 14, fontFamily: SERIF, fontSize: tileH > 300 ? 150 : 120, lineHeight: 1, color: 'inherit', opacity: 0.85 }}>{i + 1}</span>
              <Icon id={iconAt(cue.stepIcons, i, 'CircleCheck')} size={40} color="currentColor" strokeWidth={1.4} style={{ position: 'absolute', right: 26, top: 26, opacity: 0.7 }} />
            </Tile>
            <Fit x={x0 + i * (cw + gap)} y={tileTop + tileH + 18} w={cw - 10} h={H - tileTop - tileH - 18} min={0.55} deps={[s, cw]}>
              <div style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: fs(32), lineHeight: 1.15, color: INK, ...up(frame, st + 10, 18, 12) }}>{s}</div>
            </Fit>
          </React.Fragment>
        );
      })}
    </>
  );
}

function StatSlide({ cue, index, frame }) {
  const label = clean(cue.stat?.label);
  return (
    <>
      <Headline text={cue.title} x={0} y={TOP + 4} w={560} h={380} frame={frame} />
      <Body text={cue.body} x={0} y={470} w={520} h={200} frame={frame} size={24} />
      <Tile part="figure" label="Number tile" x={620} y={TOP} w={1080} h={H - TOP} frame={frame} start={4}>
        <span style={{ position: 'absolute', right: 36, top: 30, ...SMALL, opacity: 0.6 }}>Figure {pad2(index + 1)}</span>
        <Fit x={44} y={60} w={990} h={340} min={0.35} deps={[cue.stat?.value, cue.stat?.prefix, cue.stat?.suffix]} align="end">
          <div style={{ fontFamily: SERIF, fontSize: fs(270), lineHeight: 0.9, letterSpacing: '-0.02em', color: 'inherit', whiteSpace: 'nowrap' }}>{counted(cue.stat, frame, 12, 48)}</div>
        </Fit>
        {label && (
          <Fit x={48} y={440} w={760} h={130} min={0.6} deps={[label]} align="end">
            <div style={{ fontFamily: CONDENSED, fontWeight: 700, fontSize: fs(34), lineHeight: 1.2, color: 'inherit', ...up(frame, 36, 18, 10) }}>{label}</div>
          </Fit>
        )}
      </Tile>
    </>
  );
}

function BarsSlide({ cue, frame }) {
  const L = useContext(Look);
  const list = items(cue).slice(0, 5);
  const shares = barShares(list);
  const n = Math.max(list.length, 1);
  const x0 = 520;
  const gap = 22;
  const cw = (W - x0 - gap * (n - 1)) / n;
  const base = H - 74;
  const hasAccent = list.some((b) => b.accent);
  return (
    <>
      <Headline text={cue.title} x={0} y={TOP + 4} w={470} h={360} frame={frame} />
      <Body text={cue.body} x={0} y={450} w={440} h={220} frame={frame} size={22} />
      {list.map((b, i) => {
        const deep = hasAccent ? b.accent : false;
        const P = partOf(L, `bar-${i + 1}`, `${clean(b.label) || `Bar ${i + 1}`} bar`, 'color shape');
        const fill = P.own || (deep ? L.ac : tint(L, i % 2 === 0));
        const ink = P.own ? P.onAc : deep ? (L.onAc || WHITE) : INK;
        const full = Math.max(120, shares[i] * (base - TOP));
        const hgt = full * ease(frame, at(i, n, 10, 32, 6), 32);
        return (
          <React.Fragment key={i}>
            <div {...P.attrs} style={{ position: 'absolute', left: x0 + i * (cw + gap), top: base - hgt, width: cw, height: hgt, borderRadius: P.rad, background: fill, overflow: 'hidden' }}>
              <div style={{ position: 'absolute', left: 26, top: 22, right: 20, fontFamily: SERIF, fontSize: 60, lineHeight: 1, color: ink, whiteSpace: 'nowrap', opacity: ease(frame, 40, 18) }}>{clean(b.display) || b.value}</div>
              {clean(b.badge) && <div style={{ position: 'absolute', left: 26, top: 92, fontFamily: CONDENSED, fontSize: 20, color: ink, opacity: 0.8 * ease(frame, 46, 16) }}>{b.badge}</div>}
            </div>
            <div style={{ position: 'absolute', left: x0 + i * (cw + gap), top: base + 16, width: cw, fontFamily: CONDENSED, fontWeight: 700, fontSize: 28, lineHeight: 1.15, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', opacity: ease(frame, 30, 18) }}>{clean(b.label)}</div>
          </React.Fragment>
        );
      })}
    </>
  );
}

function OrbitSlide({ cue, collab, frame }) {
  const L = useContext(Look);
  const list = chips(cue).slice(0, 8);
  const cols = list.length > 4 ? Math.ceil(list.length / 2) : list.length;
  const rows = list.length > 4 ? 2 : 1;
  const gx = 440;
  const gap = 18;
  const tw = (W - gx - gap * (cols - 1)) / Math.max(cols, 1);
  const th = rows === 2 ? 170 : 250;
  const drift = Math.sin(turn(frame) * Math.PI * 2) * 6;
  return (
    <>
      <Tile part="logo-tile" label="Logo tile" x={0} y={TOP} w={420} h={400} frame={frame} start={4} photo={L.photo || ''} style={{ display: 'grid', placeItems: 'center' }}>
        <span style={{ translate: `0px ${drift}px` }}><BrandLogo collab={collab} size={150} bg={WHITE} ink={INK} radius={36} /></span>
      </Tile>
      {list.map((c, i) => {
        const r = Math.floor(i / cols);
        const k = i % cols;
        return (
          <Tile key={i} part={`chip-${i + 1}`} label={`${c} tile`} x={gx + k * (tw + gap)} y={TOP + r * (th + gap)} w={tw} h={th} frame={frame} start={at(i, list.length, 8, 26, 5)} tilt={3} deep={i % 3 === 1}>
            <Icon id={iconAt(cue.chipIcons, i, 'Link')} size={36} color="currentColor" strokeWidth={1.4} style={{ position: 'absolute', left: 22, top: 22 }} />
            <div style={{ position: 'absolute', left: 22, right: 18, bottom: 18, fontFamily: CONDENSED, fontWeight: 700, fontSize: 26, lineHeight: 1.15, color: 'inherit' }}>{c}</div>
          </Tile>
        );
      })}
      <Body text={cue.eyebrow || cue.body} x={0} y={500} w={420} h={170} frame={frame} size={22} />
      <Headline text={cue.title} x={900} y={430} w={800} h={240} size={84} frame={frame} align="end" start={14} />
    </>
  );
}

function CtaSlide({ cue, collab, frame }) {
  const L = useContext(Look);
  return (
    <>
      <Stones collab={collab} frame={frame} />
      <Headline text={cue.title} x={760} y={TOP + 20} w={900} h={300} size={104} frame={frame} start={10} />
      <Body text={cue.body} x={760} y={400} w={720} h={100} frame={frame} align="start" />
      <CtaButton label={buttonLabel(cue)} frame={frame} L={L} x={760} y={512} start={26} bg={L.ac} ink={L.onAc || WHITE} radius={L.rad} font={CONDENSED} size={28} weight={700} halo={TILE_DEEP} />
      {hasCollab(collab) && (
        <div style={{ position: 'absolute', left: 1180, top: 534, ...SMALL, fontSize: 26, opacity: ease(frame, 36, 18) }}>
          {firstName(collab)} <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 34 }}>for</span> {clean(collab.prospectName)}
        </div>
      )}
    </>
  );
}

const KINDS = { title: TitleSlide, stat: StatSlide, flow: FlowSlide, bars: BarsSlide, orbit: OrbitSlide, cta: CtaSlide };

export function Content({ cue, kind, collab, index = 0, total = 1, frame = 0 }) {
  const K = KINDS[kind] || TitleSlide;
  return (
    <div data-template="editorial" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, color: INK, fontFamily: CONDENSED }}>
      <RunningHead collab={collab} index={index} frame={frame} />
      <Look.Provider value={lookKit(cue?.look, INK, 32)}>
        <K cue={cue || {}} index={index} total={total} collab={collab} frame={frame} />
      </Look.Provider>
    </div>
  );
}
