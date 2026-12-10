// Bell Live: the product presenting itself. Frosted white with soft violet and
// cyan light, Inter headlines whose last words turn to Instrument Serif, and a
// 3D bell on every slide that anyone in the call can ring.
import React from 'react';
import { INTER, SERIF } from '../fonts';
import { ease } from '../motion';
import Icon from '../Icon';
import Bell3D from '../bell/Bell3D';
import { sceneFor } from '../bell/scenes';
import { at, buttonLabel, chips, clean, emphasis, fs, iconAt, partOf, lookKit, steps, textAttrs, up } from './helpers';
import { CtaButton, Fit } from './parts';

const INK = '#12142a';
const SOFT = '#4b5072';
const VIOLET = '#6d28d9';
const GRAD = 'linear-gradient(100deg, #7c3aed 10%, #0891b2 95%)';
const GLASS = { background: 'rgba(255, 255, 255, 0.78)', boxShadow: '0 2px 6px rgba(18, 20, 42, 0.04), 0 24px 60px rgba(76, 29, 149, 0.1), inset 0 0 0 1.5px rgba(255, 255, 255, 0.9)' };

export function Background({ width, height, index }) {
  const flip = index % 2 === 1;
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width, height, background: [
      `radial-gradient(60% 70% at ${flip ? '10%' : '88%'} 8%, rgba(124, 58, 237, 0.2), rgba(124, 58, 237, 0) 70%)`,
      `radial-gradient(55% 70% at ${flip ? '92%' : '8%'} 100%, rgba(6, 182, 212, 0.2), rgba(6, 182, 212, 0) 70%)`,
      '#f8f8fe'].join(', ') }} />
  );
}

// Headline and text in one box, so the text always sits right under the headline.
function Copy({ cue, frame, w, size, h, top = 0 }) {
  const [a, b] = emphasis(cue.title);
  return (
    <>
      {clean(cue.eyebrow) && (
        <div {...textAttrs('eyebrow', 'Eyebrow')} style={{ position: 'absolute', left: 0, top, padding: '10px 24px', borderRadius: 999, ...GLASS, color: VIOLET, fontSize: 24, fontWeight: 600, whiteSpace: 'nowrap', ...up(frame, 2, 18, 14) }}>{clean(cue.eyebrow)}</div>
      )}
      <Fit x={0} y={top + 80} w={w} h={h} min={0.5} deps={[cue.title, cue.body, w, h]}>
        <div {...textAttrs('headline', 'Headline')} style={{ fontSize: fs(size), fontWeight: 700, lineHeight: 1.06, letterSpacing: '-0.035em', color: INK, textWrap: 'balance', ...up(frame, 6, 22, 26) }}>
          {a}
          {b && <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 400, fontSize: '1.1em', letterSpacing: '-0.015em', background: GRAD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', paddingRight: '0.08em' }}>{b}</span>}
        </div>
        {clean(cue.body) && <div {...textAttrs('body', 'Text')} style={{ marginTop: fs(size * 0.26), maxWidth: 760, fontSize: fs(36), lineHeight: 1.42, color: SOFT, ...up(frame, 16, 20, 16) }}>{clean(cue.body)}</div>}
      </Fit>
    </>
  );
}

function StepCard({ L, i, n, w, label, icon, frame }) {
  const P = partOf(L, `step-${i + 1}`, `Step ${i + 1}`, 'color shape');
  const ink = P.own ? P.onAc : INK;
  return (
    <div {...P.attrs} style={{ position: 'absolute', left: i * (w + 24), top: 424, width: w, height: 236, borderRadius: Math.max(P.rad, 30), ...GLASS, ...(P.own ? { background: P.own } : {}), color: ink, ...up(frame, at(i, n, 16, 22, 8), 22, 36) }}>
      <span style={{ position: 'absolute', left: 30, top: 28, width: 64, height: 64, borderRadius: 999, display: 'grid', placeItems: 'center', background: GRAD, color: '#ffffff' }}><Icon id={icon} size={32} color="#ffffff" /></span>
      <span style={{ position: 'absolute', right: 32, top: 40, fontSize: 28, fontWeight: 600, color: P.own ? ink : VIOLET }}>{i + 1}</span>
      <div style={{ position: 'absolute', left: 30, right: 24, bottom: 28, fontSize: 32, lineHeight: 1.2, fontWeight: 600, letterSpacing: '-0.015em', textWrap: 'balance' }}>{label}</div>
    </div>
  );
}

function Flow({ cue, L, frame, scene, still }) {
  const list = steps(cue);
  const w = (1700 - (list.length - 1) * 24) / list.length;
  return (
    <>
      <Copy cue={cue} frame={frame} w={900} size={92} h={320} />
      <Bell3D kind={scene} count={list.length} x={960} y={-40} w={740} h={450} still={still} />
      {list.map((s, i) => <StepCard key={i} L={L} i={i} n={list.length} w={w} label={s} icon={iconAt(cue.stepIcons, i, 'CircleCheck')} frame={frame} />)}
    </>
  );
}

function Tools({ cue, frame, scene, still }) {
  const list = chips(cue);
  return (
    <>
      <Copy cue={cue} frame={frame} w={860} size={92} h={230} />
      <div style={{ position: 'absolute', left: 0, top: 330, width: 860, display: 'flex', flexWrap: 'wrap', gap: 18 }}>
        {list.map((c, i) => (
          <span key={i} data-part={`chip-${i + 1}`} data-edit="text" data-label={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '14px 32px 14px 14px', borderRadius: 999, ...GLASS, fontSize: 32, fontWeight: 600, letterSpacing: '-0.015em', color: INK, whiteSpace: 'nowrap', ...up(frame, at(i, list.length, 18, 20, 6), 20, 22) }}>
            <span style={{ width: 62, height: 62, borderRadius: 999, display: 'grid', placeItems: 'center', background: GRAD }}><Icon id={iconAt(cue.chipIcons, i, 'Sparkles')} size={30} color="#ffffff" /></span>
            {c}
          </span>
        ))}
      </div>
      <Bell3D kind={scene} count={list.length} x={900} y={-30} w={800} h={700} still={still} />
    </>
  );
}

// Guests tap a card to vote; the call draws the tap targets and the counts.
function Vote({ cue, L, frame, scene, still }) {
  const list = cue.extra.plans;
  const w = (1700 - (list.length - 1) * 28) / list.length;
  return (
    <>
      <Copy cue={cue} frame={frame} w={1080} size={88} h={210} />
      <Bell3D kind={scene} x={1180} y={-60} w={520} h={360} still={still} />
      {list.map((p, i) => {
        const P = partOf(L, `plan-${i + 1}`, `${p.plan} card`, 'color shape');
        return (
          <div key={i} {...P.attrs} data-vote={i} data-vote-label={p.plan} style={{ position: 'absolute', left: i * (w + 28), top: 320, width: w, height: 340, borderRadius: Math.max(P.rad, 34), ...GLASS, ...(P.own ? { background: P.own, color: P.onAc } : { color: INK }), ...up(frame, at(i, list.length, 14, 24, 8), 24, 40) }}>
            <span style={{ position: 'absolute', left: 36, top: 34, width: 76, height: 76, borderRadius: 999, display: 'grid', placeItems: 'center', background: GRAD }}><Icon id={iconAt(cue.stepIcons, i, 'Sparkles')} size={38} color="#ffffff" /></span>
            <div style={{ position: 'absolute', left: 36, right: 30, top: 138, fontSize: 42, fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.1 }}>{p.plan}</div>
            <div style={{ position: 'absolute', left: 36, right: 34, top: 200, fontSize: 27, lineHeight: 1.36, color: P.own ? 'inherit' : SOFT }}>{p.features?.[0]}</div>
          </div>
        );
      })}
    </>
  );
}

function Title({ cue, kind, L, frame, scene, still }) {
  return (
    <>
      <Copy cue={cue} frame={frame} w={860} size={128} h={kind === 'cta' ? 490 : 570} top={kind === 'cta' ? 0 : 40} />
      <Bell3D kind={scene} x={880} y={-30} w={820} h={710} still={still} />
      {kind === 'cta' && <CtaButton label={buttonLabel(cue)} frame={frame} x={0} y={600} start={30} bg="#6d28d9" ink="#ffffff" font={INTER} size={30} L={L} />}
    </>
  );
}

export function Content({ cue, kind, frame, still = false }) {
  const L = lookKit(cue.look, VIOLET, 30);
  const scene = sceneFor(cue, kind);
  const props = { cue, kind, L, frame, scene, still };
  const t = ease(frame, 0, 10);
  return (
    <div data-template="bell" style={{ position: 'absolute', inset: 0, fontFamily: INTER, color: INK, opacity: t }}>
      {kind === 'flow' ? <Flow {...props} /> : kind === 'orbit' ? <Tools {...props} /> : kind === 'cta' && cue.extra?.plans?.length ? <Vote {...props} /> : <Title {...props} />}
    </div>
  );
}
