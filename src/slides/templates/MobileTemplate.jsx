// Product: the product review template (from "Mobile Strategy Review", CC BY
// 4.0). Section slides are black with a grainy colour field bleeding in from
// the right; content slides are white with grey modules. Inter Tight with tight
// tracking stands in for Whyte, Inter for body copy, and a slim footer runs
// along the bottom. The colour field takes the presenter's brand colours.
import React, { createContext, useContext, useId } from 'react';
import { Img } from 'remotion';
import { GROTESK, INTER } from '../fonts';
import { ease, turn } from '../motion';
import Icon from '../Icon';
import { rgba } from '../color';
import { DONE, H, W, at, barShares, buttonLabel, lookKit, partOf, photoStyle, chips, clean, counted, firstName, fs, hasCollab, iconAt, items, pad2, runningLabel, steps, up, textAttrs } from './helpers';
import { BrandLogo, CtaButton, Fit } from './parts';

const BLACK = '#000000';
const WHITE = '#ffffff';
const MODULE = '#efefef';
const HERO = new Set(['title0', 'cta', 'orbit']);
const isHero = (kind, index) => HERO.has(kind === 'title' && index === 0 ? 'title0' : kind);

// The grainy field: brand colours glowing out of black from the right edge,
// drifting very slowly.
export function Background({ width, height, kind, index, colors, frame }) {
  const id = useId().replace(/:/g, '');
  if (!isHero(kind, index)) return <div style={{ position: 'absolute', left: 0, top: 0, width, height, background: WHITE }} />;
  const a = colors?.primary || '#3a7bd5';
  const b = colors?.accent || '#9ad1ff';
  const c = colors?.secondary || '#c86dd7';
  const drift = Math.sin(turn(frame) * Math.PI * 2) * 3 + ease(frame, 0, 60) * 4;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width, height, background: BLACK, overflow: 'hidden' }}>
      <div style={{
        position: 'absolute', inset: '-10%',
        background: [
          `radial-gradient(60% 75% at ${86 - drift}% ${92 - drift}%, ${rgba(b, 0.95)} 0%, ${rgba(b, 0)} 60%)`,
          `radial-gradient(70% 80% at ${100 - drift}% ${30 + drift}%, ${rgba(c, 0.85)} 0%, ${rgba(c, 0)} 62%)`,
          `radial-gradient(80% 90% at ${74 + drift}% ${70}%, ${rgba(a, 0.95)} 0%, ${rgba(a, 0)} 66%)`,
          `linear-gradient(100deg, ${BLACK} 22%, rgba(0, 0, 0, 0) 70%)`,
        ].join(', '),
        opacity: ease(frame, 0, 36),
      }} />
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.55 }} aria-hidden="true">
        <filter id={`grain${id}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width="100%" height="100%" filter={`url(#grain${id})`} />
      </svg>
    </div>
  );
}

function Footer({ collab, index, dark, frame, label }) {
  const ink = dark ? WHITE : BLACK;
  return (
    <div style={{ position: 'absolute', left: 0, top: H - 26, width: W, display: 'flex', alignItems: 'center', gap: 40, fontFamily: INTER, fontSize: 18, letterSpacing: '-0.01em', color: ink, opacity: ease(frame, 4, 20) }}>
      <i style={{ width: 26, height: 26, borderRadius: 4, background: ink, flex: 'none' }} />
      <span style={{ width: 300, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{runningLabel(collab, 'Product review')}</span>
      <span style={{ opacity: 0.7, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
      <span>{pad2(index + 1)}</span>
    </div>
  );
}

function Big({ part = 'headline', text, x = 0, y = 0, w, h, size, frame, color = BLACK, start = 6 }) {
  return (
    <Fit attrs={textAttrs(part, 'Headline')} x={x} y={y} w={w} h={h} min={0.4} deps={[text, w, h]}>
      <div style={{ fontFamily: GROTESK, fontWeight: 400, fontSize: fs(size), lineHeight: 0.98, letterSpacing: '-0.05em', color, textWrap: 'balance', ...up(frame, start, 24, 30) }}>{clean(text)}</div>
    </Fit>
  );
}

function Lede({ part = 'body', text, x, y, w, h, frame, color = BLACK, size = 32, start = 16 }) {
  if (!clean(text)) return null;
  return (
    <Fit attrs={textAttrs(part, 'Text')} x={x} y={y} w={w} h={h} min={0.6} deps={[text]}>
      <div style={{ fontFamily: INTER, fontSize: fs(size), lineHeight: 1.25, letterSpacing: '-0.03em', color, opacity: 0.7, ...up(frame, start, 20, 14) }}>{clean(text)}</div>
    </Fit>
  );
}

// A grey module that wipes in from its top edge.
// The presenter's look for this slide (accent, corners, photo).
const Look = createContext(lookKit(null, BLACK, 4));
// Grey modules, or the presenter's colour washed out to the same strength.
const moduleTint = (L) => (L.onAc ? rgba(L.ac, 0.14) : MODULE);

// A grey module that wipes in from its top edge; a photo fills it when given.
// Each module is its own piece (photo, colour, corners).
function Module({ part, label, x, y, w, h, frame, start, color, photo, children }) {
  const L = useContext(Look);
  const P = partOf(L, part, label);
  const t = ease(frame, start, 26);
  const img = P.photo || photo;
  return (
    <div {...P.attrs} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: P.rad, background: P.own || color || moduleTint(L), color: P.own ? P.onAc : BLACK, overflow: 'hidden', clipPath: `inset(0 0 ${(1 - t) * 100}% 0 round ${P.rad}px)` }}>
      {img ? <Img src={img} style={photoStyle(P.frame, 1.08 - 0.08 * ease(frame, start, 80))} /> : children}
    </div>
  );
}

// ---------- kinds ----------

function TitleSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  if (index === 0) {
    return (
      <>
        <Big text={cue.title} y={0} w={1150} h={480} size={170} frame={frame} color={WHITE} />
        <Lede text={cue.body} x={0} y={500} w={900} h={110} frame={frame} color={WHITE} size={28} />
        <Footer collab={collab} index={index} dark frame={frame} label={clean(cue.eyebrow) || (hasCollab(collab) ? `Prepared by ${firstName(collab)}` : 'Review')} />
      </>
    );
  }
  return (
    <>
      <Big text={cue.title} w={760} h={420} size={100} frame={frame} />
      <Lede text={cue.body} x={1000} y={0} w={700} h={330} frame={frame} />
      <Module part="picture" label="Picture panel" x={1000} y={360} w={700} h={250} frame={frame} start={20} photo={L.photo}>
        <Icon id={cue.icon || 'Sparkles'} size={92} color="currentColor" strokeWidth={1.2} style={{ position: 'absolute', right: 34, bottom: 30, opacity: 0.8 }} />
        {clean(cue.eyebrow) && <span style={{ position: 'absolute', left: 30, top: 26, fontFamily: INTER, fontSize: 22, color: 'inherit', opacity: 0.7 }}>{cue.eyebrow}</span>}
      </Module>
      <Footer collab={collab} index={index} frame={frame} label={clean(cue.eyebrow)} />
    </>
  );
}

function FlowSlide({ cue, collab, index, frame }) {
  const list = steps(cue).slice(0, 5);
  const n = Math.max(list.length, 1);
  const gap = 6;
  const cw = (W - gap * (n - 1)) / n;
  return (
    <>
      <Big text={cue.title} w={1000} h={170} size={84} frame={frame} />
      <Lede text={cue.body} x={1100} y={0} w={600} h={170} frame={frame} size={26} />
      {list.map((s, i) => {
        const st = at(i, n, 12, 24, 8);
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: i * (cw + gap), top: 214, width: cw - 20, ...up(frame, st, 18, 12) }}>
              <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 22, color: BLACK }}>Step {i + 1}</div>
            </div>
            <div style={{ position: 'absolute', left: i * (cw + gap), top: 250, width: cw - 16, height: 92 }}>
              <Fit x={0} y={0} w={cw - 16} h={92} min={0.55} deps={[s, cw]}>
                <div style={{ fontFamily: INTER, fontSize: fs(24), lineHeight: 1.25, letterSpacing: '-0.02em', color: BLACK, opacity: 0.7, ...up(frame, st + 4, 18, 10) }}>{s}</div>
              </Fit>
            </div>
            <Module part={`step-${i + 1}`} label={`Step ${i + 1} panel`} x={i * (cw + gap)} y={356} w={cw} h={262} frame={frame} start={st + 6}>
              <Icon id={iconAt(cue.stepIcons, i, 'CircleCheck')} size={64} color="currentColor" strokeWidth={1.2} style={{ position: 'absolute', left: 26, bottom: 24, opacity: 0.75 }} />
            </Module>
          </React.Fragment>
        );
      })}
      <Footer collab={collab} index={index} frame={frame} label={clean(cue.eyebrow)} />
    </>
  );
}

function StatSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  const label = clean(cue.stat?.label);
  return (
    <>
      <Module part="picture" label="Picture panel" x={0} y={0} w={500} h={300} frame={frame} start={4} photo={L.photo}>
        <span style={{ position: 'absolute', left: 0, right: 0, top: 22, textAlign: 'center', fontFamily: INTER, fontSize: 18, opacity: 0.7 }}>{clean(cue.eyebrow) || 'Overview'}</span>
        <Icon id={cue.icon || 'TrendingUp'} size={84} color="currentColor" strokeWidth={1.2} style={{ position: 'absolute', left: 'calc(50% - 42px)', top: 110, opacity: 0.75 }} />
      </Module>
      <Module part="title-box" label="Headline panel" x={0} y={310} w={1010} h={300} frame={frame} start={10}>
        <Fit x={30} y={30} w={900} h={240} min={0.55} deps={[cue.title, cue.body]}>
          <div style={{ fontFamily: GROTESK, fontSize: fs(54), lineHeight: 1.02, letterSpacing: '-0.04em', color: 'inherit' }}>{clean(cue.title)}</div>
          {clean(cue.body) && <div style={{ fontFamily: INTER, fontSize: fs(22), lineHeight: 1.35, color: 'inherit', opacity: 0.7, marginTop: 16 }}>{clean(cue.body)}</div>}
        </Fit>
      </Module>
      <Module part="logo-box" label="Logo panel" x={510} y={0} w={500} h={300} frame={frame} start={7}>
        <span style={{ position: 'absolute', left: 0, right: 0, top: 22, textAlign: 'center', fontFamily: INTER, fontSize: 18, opacity: 0.7 }}>{runningLabel(collab, 'Review')}</span>
        <span style={{ position: 'absolute', left: 'calc(50% - 50px)', top: 100, width: 100, height: 100 }}><BrandLogo collab={collab} size={100} bg={WHITE} ink={BLACK} radius={22} /></span>
      </Module>
      <Module part="number-box" label="Number panel" x={1020} y={0} w={680} h={610} frame={frame} start={13}>
        <Fit x={40} y={40} w={600} h={330} min={0.35} deps={[cue.stat?.value]} align="end">
          <div style={{ fontFamily: GROTESK, fontSize: fs(220), lineHeight: 0.9, letterSpacing: '-0.06em', color: 'inherit', whiteSpace: 'nowrap' }}>{counted(cue.stat, frame, 16, 46)}</div>
        </Fit>
        {label && (
          <Fit x={40} y={400} w={600} h={180} min={0.6} deps={[label]} align="end">
            <div style={{ fontFamily: INTER, fontSize: fs(26), lineHeight: 1.3, letterSpacing: '-0.02em', color: 'inherit', opacity: 0.75, ...up(frame, 40, 18, 10) }}>{label}</div>
          </Fit>
        )}
      </Module>
      <Footer collab={collab} index={index} frame={frame} label={clean(cue.eyebrow)} />
    </>
  );
}

function BarsSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  const list = items(cue).slice(0, 5);
  const shares = barShares(list);
  const n = Math.max(list.length, 1);
  const x0 = 720;
  const gap = 6;
  const cw = (W - x0 - gap * (n - 1)) / n;
  const base = 610;
  const hasAccent = list.some((b) => b.accent);
  return (
    <>
      <Big text={cue.title} w={640} h={330} size={88} frame={frame} />
      <Lede text={cue.body} x={0} y={360} w={620} h={230} frame={frame} size={26} />
      {list.map((b, i) => {
        const dark = hasAccent ? b.accent : i === n - 1;
        const full = Math.max(110, shares[i] * 560);
        const st = at(i, n, 10, 30, 7);
        const t = ease(frame, st, 30);
        const B = partOf(L, `bar-${i + 1}`, `${clean(b.label) || `Bar ${i + 1}`} bar`, 'color shape');
        const ink = B.own ? B.onAc : dark ? (L.onAc || WHITE) : BLACK;
        return (
          <div key={i} {...B.attrs} style={{ position: 'absolute', left: x0 + i * (cw + gap), top: base - full * t, width: cw, height: full * t, borderRadius: B.rad, background: B.own || (dark ? L.ac : moduleTint(L)), overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: 22, top: 18, right: 16, fontFamily: INTER, fontSize: 18, color: ink, opacity: 0.75, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{clean(b.label)}</div>
            <div style={{ position: 'absolute', left: 22, bottom: 18, right: 12, fontFamily: GROTESK, fontSize: 56, lineHeight: 1, letterSpacing: '-0.05em', color: ink, whiteSpace: 'nowrap', opacity: ease(frame, st + 16, 14) }}>{clean(b.display) || b.value}</div>
            {clean(b.badge) && <div style={{ position: 'absolute', left: 22, top: 46, fontFamily: INTER, fontWeight: 600, fontSize: 17, color: ink }}>{b.badge}</div>}
          </div>
        );
      })}
      <Footer collab={collab} index={index} frame={frame} label={clean(cue.eyebrow)} />
    </>
  );
}

// A phone outline with the presenter's logo on screen, features around it.
function OrbitSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  const Ph = partOf(L, 'phone', 'Phone', 'color photo');
  const list = chips(cue).slice(0, 6);
  const px = 1180;
  const pw = 250;
  const ph = 520;
  const py = 40;
  const t = ease(frame, 6, 30);
  const float = Math.sin(turn(frame) * Math.PI * 2) * 6;
  const left = list.filter((_, i) => i % 2 === 0);
  const right = list.filter((_, i) => i % 2 === 1);
  const row = (j, k) => py + 90 + (k > 1 ? (j * (ph - 180)) / (k - 1) : (ph - 180) / 2);
  return (
    <>
      <Big text={cue.title} w={720} h={380} size={120} frame={frame} color={WHITE} />
      <Lede text={cue.body} x={0} y={410} w={680} h={170} frame={frame} color={WHITE} size={26} />
      <div {...Ph.attrs} style={{ position: 'absolute', left: px - pw / 2, top: py + (1 - t) * 60 + float, width: pw, height: ph, borderRadius: 44, overflow: 'hidden', boxShadow: `inset 0 0 0 9px ${Ph.own || (L.onAc ? L.ac : WHITE)}`, background: 'rgba(255, 255, 255, 0.06)', opacity: t, display: 'grid', placeItems: 'center' }}>
        {Ph.photo || L.photo
          ? <Img src={Ph.photo || L.photo} style={{ ...photoStyle(Ph.frame), inset: 9, width: 'calc(100% - 18px)', height: 'calc(100% - 18px)', borderRadius: 36, objectFit: 'cover' }} />
          : <BrandLogo collab={collab} size={96} bg={WHITE} ink={BLACK} radius={24} />}
        <span style={{ position: 'absolute', top: 22, width: 76, height: 22, borderRadius: 11, background: Ph.own || (L.onAc ? L.ac : WHITE) }} />
      </div>
      {[...left.map((c, j) => ({ c, side: -1, y: row(j, left.length), k: list.indexOf(c) })), ...right.map((c, j) => ({ c, side: 1, y: row(j, right.length), k: list.indexOf(c) }))].map(({ c, side, y, k }, i) => {
        const st = at(i, list.length, 20, 18, 6);
        const x = px + side * (pw / 2 + 40);
        return (
          <div key={k} style={{ position: 'absolute', top: y - 24, ...(side < 0 ? { right: W - x, textAlign: 'right' } : { left: x }), width: 220, ...up(frame, st, 18, 12) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: side < 0 ? 'flex-end' : 'flex-start', fontFamily: INTER, fontWeight: 600, fontSize: 22, color: WHITE }}>
              {side > 0 && <Icon id={iconAt(cue.chipIcons, k, 'Link')} size={22} color={WHITE} />}
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c}</span>
              {side < 0 && <Icon id={iconAt(cue.chipIcons, k, 'Link')} size={22} color={WHITE} />}
            </div>
          </div>
        );
      })}
      <Footer collab={collab} index={index} dark frame={frame} label={clean(cue.eyebrow)} />
    </>
  );
}

function CtaSlide({ cue, collab, index, frame }) {
  const L = useContext(Look);
  return (
    <>
      <Big text={cue.title} w={1200} h={360} size={140} frame={frame} color={WHITE} />
      <Lede text={cue.body} x={0} y={376} w={900} h={90} frame={frame} color={WHITE} size={28} />
      <CtaButton label={buttonLabel(cue)} frame={frame} L={L} x={0} y={488} start={24} bg={L.onAc ? L.ac : WHITE} ink={L.onAc || BLACK} radius={L.rad === 4 ? 999 : L.rad} font={INTER} size={26} weight={500} halo="rgba(255,255,255,0.6)" />
      {hasCollab(collab) && (
        <div style={{ position: 'absolute', left: 520, top: 512, display: 'flex', alignItems: 'center', gap: 14, fontFamily: INTER, fontSize: 22, color: WHITE, opacity: ease(frame, 34, 18) }}>
          <BrandLogo collab={collab} size={40} bg={WHITE} ink={BLACK} radius={10} />
          {firstName(collab)} for {clean(collab.prospectName)}
        </div>
      )}
      <Footer collab={collab} index={index} dark frame={frame} label={clean(cue.eyebrow) || 'Next step'} />
    </>
  );
}

const KINDS = { title: TitleSlide, stat: StatSlide, flow: FlowSlide, bars: BarsSlide, orbit: OrbitSlide, cta: CtaSlide };

export function Content({ cue, kind, collab, index = 0, total = 1, frame = 0 }) {
  const K = KINDS[kind] || TitleSlide;
  const dark = isHero(kind, index);
  return (
    <div data-template="product" data-done={DONE} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, color: dark ? WHITE : BLACK, fontFamily: INTER }}>
      <Look.Provider value={lookKit(cue?.look, BLACK, 4)}>
        <K cue={cue || {}} index={index} total={total} collab={collab} frame={frame} />
      </Look.Provider>
    </div>
  );
}
