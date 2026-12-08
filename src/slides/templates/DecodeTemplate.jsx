// Decode: the sales story template (from "Decode Template" by Katya Kovalenko,
// CC BY 4.0). Off-white paper, Times headlines whose last clause turns italic,
// Roboto Mono capitals for standfirsts and tags, black cards with 5px corners,
// and ASCII art that resolves out of scrambled characters as the signature
// motion. Monochrome on purpose: the presenter's logo is the only colour.
import React from 'react';
import { INTER, ROBOTO_MONO, TIMES } from '../fonts';
import { ease, turn } from '../motion';
import Icon from '../Icon';
import {
  DONE, H, W, at, barShares, buttonLabel, chips, clean, counted, emphasis, firstName, fs, hasCollab, hash, iconAt, items, lookKit, pad2, partOf, runningLabel, slide, steps, up, textAttrs } from './helpers';
import { BrandLogo, CtaButton, Fit, Photo } from './parts';

const PAPER = '#f5f5f3';
const INK = '#111111';
const GREY = '#8f8f8c';
const RAMP = ' .:-=+*#%@';
const MONO = { fontFamily: ROBOTO_MONO, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.08em' };

export function Background({ width, height }) {
  return <div style={{ position: 'absolute', left: 0, top: 0, width, height, background: PAPER }} />;
}

// ---------- ASCII art ----------

const g = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
// Soft shapes the art can take, each a density 0..1 over the unit square.
const SHAPES = {
  cloud: (x, y) => 0.95 * g(x, y, 0.5, 0.46, 0.3, 0.36) + 0.5 * g(x, y, 0.3, 0.7, 0.16, 0.18) + 0.45 * g(x, y, 0.72, 0.3, 0.14, 0.16),
  wave: (x, y) => g(x, y, 0.5, 0.5 + 0.18 * Math.sin(x * 7.5), 0.9, 0.2) * (0.55 + 0.45 * Math.sin(x * 11 + y * 4) ** 2),
  core: (x, y) => 1.1 * g(x, y, 0.5, 0.5, 0.26, 0.4) - 0.55 * g(x, y, 0.5, 0.5, 0.1, 0.16),
  drift: (x, y) => g(x, y, 0.62, 0.55, 0.42, 0.42) * (0.5 + 0.5 * Math.sin(x * 9 - y * 6) ** 2),
};

// Characters resolve from the centre out; until a cell lands it flickers
// through random glyphs, then settles on the glyph its density asks for.
function Ascii({ x, y, w, h, cell = 13, shape = 'cloud', frame, start = 2, spread = 40, opacity = 0.42, color = INK, live = 0, attrs }) {
  const cw = cell * 0.6;
  const cols = Math.floor(w / cw);
  const rows = Math.floor(h / cell);
  const f = SHAPES[shape] || SHAPES.cloud;
  const lines = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const fx = c / cols;
      const fy = r / rows;
      const d = Math.max(0, Math.min(1, f(fx, fy) + (hash(c, r) - 0.5) * 0.22));
      const land = start + Math.hypot(fx - 0.5, fy - 0.5) * spread + hash(r, c) * 12;
      if (d < 0.12) line += ' ';
      else if (frame < land - 10) line += ' ';
      else if (frame < land) line += RAMP[1 + Math.floor(hash(c, r, frame) * (RAMP.length - 1))];
      else {
        // the live variant keeps a few glyphs shimmering (seamless with the loop)
        const shimmer = live && hash(c, r) < 0.05 ? Math.sin((turn(frame) * 24 + hash(r, c)) * Math.PI * 2) * 0.12 : 0;
        line += RAMP[Math.max(1, Math.min(RAMP.length - 1, Math.round((d + shimmer) * (RAMP.length - 1))))];
      }
    }
    lines.push(line);
  }
  return (
    <div aria-hidden="true" {...(attrs || {})} style={{ position: 'absolute', left: x, top: y, width: w, height: h, overflow: 'hidden', fontFamily: ROBOTO_MONO, fontWeight: 500, fontSize: cell, lineHeight: `${cell}px`, color, opacity, whiteSpace: 'pre', letterSpacing: 0 }}>
      {lines.map((l, i) => <div key={i}>{l}</div>)}
    </div>
  );
}

// ---------- shared ----------

function Headline({ part = 'headline', text, x, y, w, h, size, frame, color = INK, center = false, start = 4 }) {
  const [lead, tail] = emphasis(text);
  return (
    <Fit attrs={textAttrs(part, 'Headline')} x={x} y={y} w={w} h={h} min={0.42} deps={[text, w, h]} align={center ? 'center' : 'start'}>
      <div style={{ fontFamily: TIMES, fontSize: fs(size), lineHeight: 1.02, letterSpacing: '-0.02em', color, textAlign: center ? 'center' : 'left', textWrap: 'balance', ...up(frame, start, 24, 30) }}>
        {lead}{tail && <em style={{ fontStyle: 'italic' }}>{tail}</em>}
      </div>
    </Fit>
  );
}

function Head({ cue, index, frame, w = 820, size = 84 }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 0, top: 14, ...MONO, fontSize: 20, color: INK, opacity: ease(frame, 2, 16) }}>[{pad2(index)}]</div>
      <Headline text={cue.title} x={100} y={0} w={w} h={250} size={size} frame={frame} />
      {clean(cue.body) && (
        <Fit attrs={textAttrs('body', 'Text')} x={960} y={10} w={740} h={230} min={0.6} deps={[cue.body]}>
          <div style={{ ...MONO, fontSize: fs(21), lineHeight: 1.7, color: INK, ...up(frame, 12, 22, 16) }}>{cue.body}</div>
        </Fit>
      )}
    </>
  );
}

function Tag({ children, style }) {
  return <span style={{ ...MONO, fontSize: 19, color: INK, padding: '10px 16px', borderRadius: 5, boxShadow: `inset 0 0 0 1.5px ${INK}`, background: PAPER, whiteSpace: 'nowrap', ...style }}>{children}</span>;
}

// ---------- kinds ----------

function TitleSlide({ cue, index, collab, frame, L }) {
  if (index === 0) {
    const tags = [...new Set([clean(cue.eyebrow) || runningLabel(collab), clean(collab?.prospectName), clean(collab?.presenterName)].filter(Boolean))];
    return (
      <>
        <Ascii x={300} y={10} w={1100} h={600} cell={14} shape="cloud" frame={frame} opacity={0.3} spread={46} />
        <Headline text={cue.title} x={150} y={110} w={1400} h={360} size={132} frame={frame} center start={10} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 10, display: 'flex', justifyContent: tags.length > 1 ? 'space-between' : 'center' }}>
          {tags.slice(0, 3).map((t, i) => <span key={t} style={up(frame, 30 + i * 6, 18, 12)}><Tag>{t}</Tag></span>)}
        </div>
      </>
    );
  }
  return (
    <>
      <Head cue={cue} index={index} frame={frame} w={840} size={92} />
      {(() => { const Pp = partOf(L, 'picture', 'Picture area', 'photo shape'); const src = Pp.photo || L.photo; return src
        ? <Photo src={src} x={0} y={290} w={W} h={390} radius={Pp.rad} fit={Pp.frame} frame={frame} start={10} attrs={Pp.attrs} />
        : <Ascii attrs={Pp.attrs} x={0} y={290} w={W} h={390} cell={13} shape="wave" frame={frame} start={16} spread={60} opacity={0.34} />; })()}
    </>
  );
}

function StatSlide({ cue, index, frame, L }) {
  const label = clean(cue.stat?.label);
  return (
    <>
      <Head cue={cue} index={index} frame={frame} />
      {(() => { const Pp = partOf(L, 'picture', 'Picture area', 'photo shape'); const src = Pp.photo || L.photo; return src
        ? <Photo src={src} x={100} y={280} w={780} h={400} radius={Pp.rad} fit={Pp.frame} frame={frame} start={10} attrs={Pp.attrs} />
        : <Ascii attrs={Pp.attrs} x={100} y={280} w={780} h={400} cell={12} shape="core" frame={frame} start={18} opacity={0.3} />; })()}
      {(() => { const C = partOf(L, 'result', 'Result card', 'color shape'); return (
      <div {...C.attrs} style={{ position: 'absolute', left: 960, top: 280, width: 740, height: 400, borderRadius: C.rad, background: C.ac, color: C.onAc || PAPER, overflow: 'hidden', ...up(frame, 8, 22, 40) }}>
        <div style={{ position: 'absolute', left: 32, top: 28, ...MONO, fontSize: 18, color: 'inherit', opacity: 0.6 }}>[ Result ]</div>
        <Fit x={32} y={70} w={676} h={200} min={0.4} deps={[cue.stat?.value, cue.stat?.prefix, cue.stat?.suffix]} align="end">
          <div style={{ fontFamily: TIMES, fontSize: fs(168), lineHeight: 1, letterSpacing: '-0.03em', color: 'inherit', whiteSpace: 'nowrap' }}>{counted(cue.stat, frame, 12, 46)}</div>
        </Fit>
        {label && (
          <Fit x={32} y={290} w={676} h={90} min={0.6} deps={[label]}>
            <div style={{ fontFamily: INTER, fontSize: fs(24), lineHeight: 1.45, color: 'inherit', opacity: 0.72, ...up(frame, 34, 18, 10) }}>{label}</div>
          </Fit>
        )}
      </div>
      ); })()}
    </>
  );
}

function FlowSlide({ cue, index, frame, L }) {
  const list = steps(cue).slice(0, 6);
  if (list.length >= 4) {
    const gap = 10;
    const cw = (W - 100 - gap * (list.length - 1)) / list.length;
    return (
      <>
        <Head cue={cue} index={index} frame={frame} />
        {list.map((s, i) => (
          <div key={i} {...partOf(L, `step-${i + 1}`, `Step ${i + 1} card`, 'color shape').attrs} style={{ position: 'absolute', left: 100 + i * (cw + gap), top: 290, width: cw, height: 390, borderRadius: partOf(L, `step-${i + 1}`).rad, background: partOf(L, `step-${i + 1}`).ac, color: partOf(L, `step-${i + 1}`).onAc || PAPER, ...up(frame, at(i, list.length, 12, 22), 22, 50) }}>
            <span style={{ position: 'absolute', left: 26, top: 26, width: 44, height: 44, borderRadius: '50%', background: PAPER, display: 'grid', placeItems: 'center' }}>
              <Icon id={iconAt(cue.stepIcons, i, 'CircleCheck')} size={22} color={INK} strokeWidth={2} />
            </span>
            <span style={{ position: 'absolute', right: 24, top: 34, ...MONO, fontSize: 18, color: 'inherit', opacity: 0.5 }}>{pad2(i + 1)}</span>
            <Fit x={26} y={150} w={cw - 52} h={210} min={0.5} deps={[s, cw]} align="end">
              <div style={{ fontFamily: TIMES, fontSize: fs(42), lineHeight: 1.1, color: 'inherit' }}>{s}</div>
            </Fit>
          </div>
        ))}
      </>
    );
  }
  const rowH = 390 / Math.max(list.length, 1);
  const lineT = ease(frame, 14, 40);
  return (
    <>
      <Head cue={cue} index={index} frame={frame} />
      {/* a dark product window whose screen decodes the signal */}
      <div {...partOf(L, 'window', 'Product window').attrs} style={{ position: 'absolute', left: 100, top: 290, width: 780, height: 390, borderRadius: partOf(L, 'window').rad, background: partOf(L, 'window').ac, overflow: 'hidden', ...up(frame, 6, 22, 40) }}>
        <div style={{ height: 34, background: '#262626', display: 'flex', alignItems: 'center', gap: 7, paddingLeft: 14 }}>
          {[0, 1, 2].map((d) => <i key={d} style={{ width: 9, height: 9, borderRadius: '50%', background: '#3e3e3e' }} />)}
        </div>
        {(partOf(L, 'window').photo || L.photo)
          ? <Photo src={partOf(L, 'window').photo || L.photo} fit={partOf(L, 'window').frame} x={0} y={34} w={780} h={356} frame={frame} start={10} />
          : <Ascii x={20} y={50} w={740} h={320} cell={12} shape="drift" frame={frame} start={12} opacity={0.75} color={partOf(L, 'window').onAc || PAPER} />}
      </div>
      <div style={{ position: 'absolute', left: 983, top: 290 + rowH / 2, width: 1.5, height: Math.max(0, rowH * (list.length - 1)) * lineT, background: INK }} />
      {list.map((s, i) => {
        const st = at(i, list.length, 16, 20, 12);
        return (
          <div key={i} style={{ position: 'absolute', left: 960, top: 290 + i * rowH, width: 740, height: rowH, display: 'flex', alignItems: 'center', gap: 34 }}>
            <span style={{ width: 48, height: 48, flex: 'none', borderRadius: '50%', background: L.ac, color: L.onAc || PAPER, display: 'grid', placeItems: 'center', fontFamily: TIMES, fontSize: 26, scale: String(ease(frame, st, 16)) }}>{i + 1}</span>
            <FitBox_ text={s} frame={frame} st={st} h={rowH - 10} />
          </div>
        );
      })}
    </>
  );
}
// A step title that shrinks to its row.
function FitBox_({ text, frame, st, h }) {
  return (
    <div style={{ position: 'relative', flex: 1, height: h }}>
      <Fit x={0} y={0} w={650} h={h} min={0.5} deps={[text, h]} align="center">
        <div style={{ fontFamily: TIMES, fontSize: fs(46), lineHeight: 1.08, color: INK, ...slide(frame, st + 2, 20, 30) }}>{text}</div>
      </Fit>
    </div>
  );
}

function BarsSlide({ cue, index, frame, L }) {
  const list = items(cue).slice(0, 5);
  const shares = barShares(list);
  const hasAccent = list.some((b) => b.accent);
  const bw = Math.min(92, 560 / Math.max(list.length, 1) - 26);
  const span = 700 / Math.max(list.length, 1);
  return (
    <>
      <Head cue={cue} index={index} frame={frame} w={840} />
      {list.slice(0, 3).map((b, i) => (
        <div key={i} style={{ position: 'absolute', left: 100, top: 300 + i * 124, width: 800, ...up(frame, at(i, 3, 14, 20), 20, 18) }}>
          <div style={{ fontFamily: TIMES, fontSize: 44, lineHeight: 1.1, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{clean(b.display) || String(b.value)} <span style={{ fontStyle: 'italic' }}>{clean(b.label)}</span></div>
          {clean(b.badge) && <div style={{ fontFamily: INTER, fontSize: 20, marginTop: 8, color: INK, opacity: 0.66 }}>{b.badge}</div>}
        </div>
      ))}
      {list.map((b, i) => {
        const dark = hasAccent ? b.accent : i === list.length - 1;
        const hgt = Math.max(16, shares[i] * 300) * ease(frame, at(i, list.length, 14, 30, 6), 30);
        const cx = 1000 + i * span + span / 2;
        return (
          <React.Fragment key={i}>
            {(() => { const B = partOf(L, `bar-${i + 1}`, `${clean(b.label) || `Bar ${i + 1}`} bar`, 'color shape'); return (
              <div {...B.attrs} style={{ position: 'absolute', left: cx - bw / 2, top: 620 - hgt, width: bw, height: hgt, borderRadius: `${B.rad}px ${B.rad}px 0 0`, background: B.own || (dark ? L.ac : GREY) }} />
            ); })()}
            <div style={{ position: 'absolute', left: cx - 80, width: 160, top: 620 - hgt - 40, textAlign: 'center', ...MONO, fontSize: 19, color: INK, opacity: ease(frame, 40, 16) }}>{clean(b.display) || b.value}</div>
            <div style={{ position: 'absolute', left: cx - span / 2, width: span, top: 636, textAlign: 'center', fontFamily: INTER, fontSize: 19, lineHeight: 1.3, color: INK, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', padding: '0 6px', opacity: ease(frame, 30, 16) }}>{clean(b.label)}</div>
          </React.Fragment>
        );
      })}
    </>
  );
}

function OrbitSlide({ cue, index, collab, frame, L }) {
  const list = chips(cue).slice(0, 8);
  const cx = 850;
  const cy = 490;
  const left = list.filter((_, i) => i % 2 === 0);
  const right = list.filter((_, i) => i % 2 === 1);
  const yAt = (j, n) => 315 + (n > 1 ? (j * 340) / (n - 1) : 170);
  const nodes = [
    ...left.map((t, j) => ({ t, k: list.indexOf(t), x: 572, y: yAt(j, left.length), side: 'l' })),
    ...right.map((t, j) => ({ t, k: list.indexOf(t), x: 1128, y: yAt(j, right.length), side: 'r' })),
  ];
  const phase = turn(frame);
  return (
    <>
      <Head cue={cue} index={index} frame={frame} w={840} />
      <Ascii x={560} y={300} w={580} h={380} cell={12} shape="core" frame={frame} start={20} opacity={0.24} live={1} />
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden="true">
        {nodes.map((n, i) => {
          const t = ease(frame, at(i, nodes.length, 18, 22, 5), 22);
          const ex = n.x + (cx - n.x) * t;
          const ey = n.y + (cy - n.y) * t;
          const p = (phase * 6 + i / nodes.length) % 1;
          return (
            <g key={i}>
              <line x1={n.x} y1={n.y} x2={ex} y2={ey} stroke={INK} strokeWidth={1.5} />
              {frame > DONE && <circle cx={n.x + (cx - n.x) * p} cy={n.y + (cy - n.y) * p} r={3.5} fill={INK} />}
            </g>
          );
        })}
      </svg>
      <div {...partOf(L, 'logo-box', 'Logo box', 'color shape').attrs} style={{ position: 'absolute', left: cx - 70, top: cy - 70, width: 140, height: 140, borderRadius: partOf(L, 'logo-box').rad, background: partOf(L, 'logo-box').ac, display: 'grid', placeItems: 'center', scale: String(ease(frame, 8, 22)) }}>
        <BrandLogo collab={collab} size={84} bg={PAPER} ink={INK} radius={4} />
      </div>
      {nodes.map((n, i) => (
        <span key={i} style={{ position: 'absolute', top: n.y - 22, ...(n.side === 'l' ? { right: W - n.x + 10 } : { left: n.x + 10 }), opacity: ease(frame, at(i, nodes.length, 24, 16, 5), 16) }}>
          <Tag style={{ display: 'inline-flex', alignItems: 'center', gap: 10, overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 420 }}>
            <Icon id={iconAt(cue.chipIcons, n.k, 'Link')} size={18} color={INK} />{n.t}
          </Tag>
        </span>
      ))}
    </>
  );
}

function CtaSlide({ cue, collab, frame, L }) {
  const tags = [clean(collab?.sellerName), hasCollab(collab) ? `${firstName(collab)} x ${clean(collab.prospectName)}` : ''].filter(Boolean);
  return (
    <>
      <Headline text={cue.title} x={100} y={0} w={820} h={330} size={96} frame={frame} />
      {clean(cue.body) && (
        <Fit x={100} y={340} w={760} h={130} min={0.6} deps={[cue.body]} align="end">
          <div style={{ fontFamily: TIMES, fontStyle: 'italic', fontSize: fs(38), lineHeight: 1.2, color: INK, ...up(frame, 20, 20, 16) }}>{cue.body}</div>
        </Fit>
      )}
      <CtaButton label={buttonLabel(cue)} frame={frame} L={L} x={100} y={584} start={24} bg={L.ac} ink={L.onAc || PAPER} radius={L.rad} font={ROBOTO_MONO} size={22} weight={500} upper />
      <div style={{ position: 'absolute', left: 100, top: 500, display: 'flex', gap: 12 }}>
        {tags.map((t, i) => <span key={t} style={up(frame, 30 + i * 6, 18, 10)}><Tag>{t}</Tag></span>)}
      </div>
      {(() => { const Pp = partOf(L, 'picture', 'Picture area', 'photo shape'); const src = Pp.photo || L.photo; return src
        ? <Photo src={src} x={960} y={0} w={740} h={680} radius={Pp.rad} fit={Pp.frame} frame={frame} start={8} attrs={Pp.attrs} />
        : <Ascii attrs={Pp.attrs} x={960} y={0} w={740} h={680} cell={13} shape="core" frame={frame} start={8} opacity={0.38} />; })()}
      <div {...partOf(L, 'logo-box', 'Logo box', 'color shape').attrs} style={{ position: 'absolute', left: 1330 - 60, top: 340 - 60, width: 120, height: 120, borderRadius: partOf(L, 'logo-box').rad, background: partOf(L, 'logo-box').ac, display: 'grid', placeItems: 'center', scale: String(ease(frame, 36, 20)) }}>
        <BrandLogo collab={collab} size={72} bg={PAPER} ink={INK} radius={4} />
      </div>
    </>
  );
}

const KINDS = { title: TitleSlide, stat: StatSlide, flow: FlowSlide, bars: BarsSlide, orbit: OrbitSlide, cta: CtaSlide };

export function Content({ cue, kind, collab, index = 0, total = 1, frame = 0 }) {
  const K = KINDS[kind] || TitleSlide;
  return (
    <div data-template="decode" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, color: INK, fontFamily: INTER }}>
      <K cue={cue || {}} index={index} total={total} collab={collab} frame={frame} L={lookKit(cue?.look, INK, 5)} />
    </div>
  );
}
