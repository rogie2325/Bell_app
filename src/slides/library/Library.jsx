// The style library: alternative looks for each slide type (pricing card,
// timeline, quote...). Each is drawn on the 1700 x 680 canvas in the active
// template's typography and colours (see themes.js), takes the presenter's
// look (accent colour, corners, photo pieces) like the templates do, and is
// a pure function of the frame.
import React from 'react';
import Icon from '../Icon';
import { rgba } from '../color';
import { ease, pop, turn } from '../motion';
import { DONE, H, W, at, barShares, buttonLabel, chips, clean, contrast, counted, fs, iconAt, items, onColor, partOf, steps, up, textAttrs } from '../templates/helpers';
import { BrandLogo, CtaButton, Fit } from '../templates/parts';
import { TIME_UNITS } from '../../presentation/variants';

// ---------- shared ----------

function Eyebrow({ T, text, frame, x = 0, y = 0 }) {
  if (!clean(text)) return null;
  return (
    <div {...textAttrs('eyebrow', 'Small label')} style={{ position: 'absolute', left: x, top: y, fontFamily: T.small, fontSize: 20, fontWeight: 500, letterSpacing: T.smallUpper ? '0.08em' : '0', textTransform: T.smallUpper ? 'uppercase' : 'none', color: T.muted, ...up(frame, 2, 16, 10) }}>{text}</div>
  );
}
function Headline({ part = 'headline', T, text, x = 0, y = 40, w = 820, h = 220, size = 84, frame, align = 'start', center = false }) {
  return (
    <Fit attrs={textAttrs(part, 'Headline')} x={x} y={y} w={w} h={h} min={0.4} deps={[text, w, h]} align={align}>
      <div style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: fs(size), lineHeight: 1.04, color: T.ink, textWrap: 'balance', textAlign: center ? 'center' : 'left', ...up(frame, 6, 22, 24) }}>{clean(text)}</div>
    </Fit>
  );
}
function Body({ part = 'body', T, text, x, y, w, h, frame, size = 26, start = 18, center = false }) {
  if (!clean(text)) return null;
  return (
    <Fit attrs={textAttrs(part, 'Text')} x={x} y={y} w={w} h={h} min={0.6} deps={[text]}>
      <div style={{ fontFamily: T.body, fontSize: fs(size), lineHeight: 1.4, color: T.muted, textAlign: center ? 'center' : 'left', ...up(frame, start, 18, 12) }}>{clean(text)}</div>
    </Fit>
  );
}
// Accent colour for this slide (the presenter's pick, else the template's) and text on it.
const accentOf = (T, L) => {
  const ac = L.onAc ? L.ac : T.accent;
  return { ac, on: L.onAc || onColor(ac) };
};

// ---------- title ----------

function Statement({ T, cue, L, frame }) {
  const { ac } = accentOf(T, L);
  const ruleT = ease(frame, 30, 30);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} x={0} y={30} />
      <Headline T={T} text={cue.title} x={0} y={80} w={W} h={400} size={150} frame={frame} align="center" />
      <div style={{ position: 'absolute', left: 0, top: 500, width: 260 * ruleT, height: 6, borderRadius: 6, background: ac }} />
      <Body T={T} text={cue.body} x={0} y={530} w={1100} h={140} frame={frame} size={28} />
    </>
  );
}

function Quote({ T, cue, L, frame }) {
  const { ac } = accentOf(T, L);
  return (
    <>
      <div style={{ position: 'absolute', left: -6, top: -40, fontFamily: T.head, fontSize: 320, lineHeight: 1, color: ac, opacity: ease(frame, 2, 24) }}>&ldquo;</div>
      <Fit x={180} y={40} w={1320} h={430} min={0.4} deps={[cue.title]} align="center">
        <div style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: fs(124), lineHeight: 1.08, color: T.ink, textWrap: 'balance', ...up(frame, 8, 26, 24) }}>{clean(cue.title)}</div>
      </Fit>
      {clean(cue.body) && (
        <div style={{ position: 'absolute', left: 180, top: 520, display: 'flex', alignItems: 'center', gap: 20, ...up(frame, 28, 18, 10) }}>
          <i style={{ width: 56 * ease(frame, 28, 20), height: 3, borderRadius: 3, background: ac }} />
          <span style={{ fontFamily: T.body, fontSize: 28, color: T.muted }}>{clean(cue.body)}</span>
        </div>
      )}
    </>
  );
}

// ---------- big number ----------

function Ring({ T, cue, L, frame }) {
  const { ac } = accentOf(T, L);
  const v = Number(cue.stat?.value) || 0;
  const share = cue.stat?.suffix === '%' ? Math.max(0, Math.min(1, v / 100)) : 1;
  const r = 230;
  const c = 2 * Math.PI * r;
  const t = ease(frame, 10, 50);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={860} h={300} size={88} frame={frame} />
      <Body T={T} text={cue.stat?.label} x={0} y={380} w={820} h={200} frame={frame} size={30} />
      <svg width={560} height={560} style={{ position: 'absolute', left: 1080, top: 60, overflow: 'visible' }} aria-hidden="true">
        <circle cx={280} cy={280} r={r} fill="none" stroke={T.soft === '#ffffff' ? rgba(T.ink, 0.1) : T.soft} strokeWidth={34} />
        <circle cx={280} cy={280} r={r} fill="none" stroke={ac} strokeWidth={34} strokeLinecap="round" strokeDasharray={`${c * share * t} ${c}`} transform="rotate(-90 280 280)" />
      </svg>
      <Fit x={1160} y={250} w={400} h={180} min={0.3} deps={[cue.stat?.value]} align="center">
        <div style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: fs(130), color: T.ink, textAlign: 'center', whiteSpace: 'nowrap' }}>{counted(cue.stat, frame, 10, 50)}</div>
      </Fit>
    </>
  );
}

function Compare({ T, cue, L, extra, frame }) {
  const { ac } = accentOf(T, L);
  const before = { ...cue.stat, value: extra?.from ?? 0 };
  const arrowT = ease(frame, 26, 20);
  const box = (x, label, stat, strong, start) => (
    <div style={{ position: 'absolute', left: x, top: 300, width: 680, ...up(frame, start, 22, 30) }}>
      <div style={{ fontFamily: T.small, fontSize: 22, letterSpacing: T.smallUpper ? '0.08em' : 0, textTransform: T.smallUpper ? 'uppercase' : 'none', color: T.muted, marginBottom: 10 }}>{label}</div>
      <div style={{ position: 'relative', height: 190 }}>
        <Fit x={0} y={0} w={680} h={190} min={0.3} deps={[stat.value]} align="end">
          <div style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: fs(180), lineHeight: 1, color: strong ? ac : T.muted, whiteSpace: 'nowrap', opacity: strong ? 1 : 0.7 }}>
            {strong ? counted(stat, frame, start + 4, 40) : counted(stat, frame, start, 30)}
          </div>
        </Fit>
      </div>
    </div>
  );
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={1400} h={200} size={80} frame={frame} />
      {box(0, 'Before', before, false, 10)}
      <svg width={120} height={60} style={{ position: 'absolute', left: 720, top: 420, opacity: arrowT }} aria-hidden="true">
        <path d={`M 0 30 L ${100 * arrowT} 30 M ${100 * arrowT - 20} 12 L ${100 * arrowT} 30 L ${100 * arrowT - 20} 48`} stroke={T.ink} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {box(880, 'After', cue.stat || {}, true, 24)}
      <Body T={T} text={cue.stat?.label} x={0} y={600} w={1600} h={70} frame={frame} size={24} start={40} />
    </>
  );
}

// ---------- steps ----------

function Timeline({ T, cue, L, extra, frame }) {
  const { ac, on } = accentOf(T, L);
  const list = steps(cue).slice(0, 6);
  const n = Math.max(list.length, 1);
  const cw = W / n;
  const y = 420;
  const unit = TIME_UNITS.find((u) => u.id === extra?.unit)?.label.split(' ')[0] || 'Step';
  const lineT = ease(frame, 10, 46);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={1300} h={200} size={80} frame={frame} />
      <div style={{ position: 'absolute', left: cw / 2, top: y - 2, width: (W - cw) * lineT, height: 4, borderRadius: 4, background: T.line, opacity: 0.35 }} />
      {list.map((s, i) => {
        const st = at(i, n, 14, 20, 8);
        const cx = i * cw + cw / 2;
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: cx - 100, width: 200, top: y - 74, textAlign: 'center', fontFamily: T.small, fontSize: 21, fontWeight: 600, letterSpacing: T.smallUpper ? '0.08em' : 0, textTransform: T.smallUpper ? 'uppercase' : 'none', color: T.muted, ...up(frame, st, 16, 10) }}>{unit} {i + 1}</div>
            <span style={{ position: 'absolute', left: cx - 22, top: y - 22, width: 44, height: 44, borderRadius: '50%', background: ac, boxShadow: `0 0 0 8px ${rgba(ac, 0.18)}`, display: 'grid', placeItems: 'center', scale: String(Math.max(0, pop(frame, st, 20))) }}>
              <Icon id={iconAt(cue.stepIcons, i, 'CircleCheck')} size={22} color={on} />
            </span>
            <div style={{ position: 'absolute', left: i * cw + 14, width: cw - 28, top: y + 46, height: H - y - 46 }}>
              <Fit x={0} y={0} w={cw - 28} h={H - y - 46} min={0.55} deps={[s, cw]}>
                <div style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: fs(40), lineHeight: 1.1, color: T.ink, textAlign: 'center', ...up(frame, st + 6, 18, 12) }}>{s}</div>
              </Fit>
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
}

function Checklist({ T, cue, L, frame }) {
  const { ac, on } = accentOf(T, L);
  const list = steps(cue).slice(0, 6);
  const n = Math.max(list.length, 1);
  const rowH = Math.min(110, 620 / n);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={700} h={420} size={92} frame={frame} />
      <Body T={T} text={cue.body} x={0} y={480} w={680} h={190} frame={frame} />
      {list.map((s, i) => {
        const st = at(i, n, 12, 18, 9);
        return (
          <div key={i} style={{ position: 'absolute', left: 820, top: 30 + i * rowH, width: 880, height: rowH - 12, display: 'flex', alignItems: 'center', gap: 26, borderBottom: `1.5px solid ${rgba(T.line, 0.18)}` }}>
            <span style={{ width: 52, height: 52, flex: 'none', borderRadius: Math.min(T.radius, 26), background: ac, display: 'grid', placeItems: 'center', scale: String(Math.max(0, pop(frame, st, 18))) }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={on} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" strokeDasharray={`${ease(frame, st + 8, 14)} 1`} />
              </svg>
            </span>
            <span style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: Math.min(46, rowH * 0.42), lineHeight: 1.1, color: T.ink, ...up(frame, st + 4, 18, 10) }}>{s}</span>
          </div>
        );
      })}
    </>
  );
}

// ---------- bar chart ----------

function HBars({ T, cue, L, frame }) {
  const { ac } = accentOf(T, L);
  const list = items(cue).slice(0, 6);
  const shares = barShares(list);
  const n = Math.max(list.length, 1);
  const rowH = Math.min(96, 420 / n);
  const hasAccent = list.some((b) => b.accent);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={1400} h={180} size={76} frame={frame} />
      {list.map((b, i) => {
        const st = at(i, n, 14, 26, 7);
        const P = partOf(L, `bar-${i + 1}`, `${clean(b.label) || `Bar ${i + 1}`} bar`, 'color shape');
        const strong = hasAccent ? b.accent : i === n - 1;
        const wFull = Math.max(24, shares[i] * 1080);
        return (
          <div key={i} style={{ position: 'absolute', left: 0, top: 250 + i * rowH, width: W, height: rowH - 16, display: 'flex', alignItems: 'center', gap: 24 }}>
            <span style={{ width: 300, flex: 'none', fontFamily: T.body, fontSize: 26, fontWeight: 600, color: T.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', ...up(frame, st, 16, 8) }}>{clean(b.label)}</span>
            <span {...P.attrs} style={{ width: wFull * ease(frame, st, 26), height: '100%', borderRadius: Math.min(P.rad, 40), background: P.own || (strong ? ac : T.soft === '#ffffff' ? rgba(T.ink, 0.12) : T.soft), flex: 'none' }} />
            <span style={{ fontFamily: T.head, fontWeight: T.headWeight, fontSize: 34, color: T.ink, whiteSpace: 'nowrap', opacity: ease(frame, st + 16, 12) }}>{clean(b.display) || b.value}</span>
            {clean(b.badge) && <span style={{ padding: '6px 14px', borderRadius: T.pill, background: rgba(ac, 0.16), fontFamily: T.body, fontSize: 18, fontWeight: 600, color: T.ink, opacity: ease(frame, st + 20, 12) }}>{b.badge}</span>}
          </div>
        );
      })}
    </>
  );
}

function Donut({ T, cue, L, frame }) {
  const { ac } = accentOf(T, L);
  const list = items(cue).slice(0, 6);
  const total = list.reduce((s, b) => s + Math.max(0, Number(b.value) || 0), 0) || 1;
  const r = 200;
  const c = 2 * Math.PI * r;
  const t = ease(frame, 8, 50);
  const hasAccent = list.some((b) => b.accent);
  const tone = (i, b) => (hasAccent ? (b.accent ? 1 : 0.3 + 0.12 * (i % 3)) : 1 - i * (0.7 / Math.max(list.length, 1)));
  let acc = 0;
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={760} h={300} size={84} frame={frame} />
      <Body T={T} text={cue.body} x={0} y={380} w={720} h={160} frame={frame} />
      <svg width={520} height={520} style={{ position: 'absolute', left: 800, top: 80, overflow: 'visible' }} aria-hidden="true">
        {list.map((b, i) => {
          const share = Math.max(0, Number(b.value) || 0) / total;
          const P = partOf(L, `bar-${i + 1}`);
          const seg = (
            <circle key={i} cx={260} cy={260} r={r} fill="none" stroke={P.own || rgba(ac, tone(i, b))} strokeWidth={90}
              strokeDasharray={`${Math.max(0, c * share * t - 4)} ${c}`} strokeDashoffset={-c * acc * t} transform="rotate(-90 260 260)" />
          );
          acc += share;
          return seg;
        })}
      </svg>
      {list.map((b, i) => (
        <div key={i} style={{ position: 'absolute', left: 1380, top: 110 + i * 78, width: 320, display: 'flex', alignItems: 'center', gap: 14, ...up(frame, at(i, list.length, 20, 16, 6), 16, 8) }}>
          <i style={{ width: 22, height: 22, borderRadius: 6, background: partOf(L, `bar-${i + 1}`).own || rgba(ac, tone(i, b)), flex: 'none' }} />
          <span style={{ flex: 1, fontFamily: T.body, fontSize: 24, color: T.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{clean(b.label)}</span>
          <span style={{ fontFamily: T.head, fontWeight: T.headWeight, fontSize: 28, color: T.ink }}>{clean(b.display) || b.value}</span>
        </div>
      ))}
    </>
  );
}

// ---------- connections ----------

function Grid({ T, cue, L, collab, frame }) {
  const { ac } = accentOf(T, L);
  const list = chips(cue).slice(0, 8);
  const cols = 4;
  const tw = (W - 3 * 20) / cols;
  const th = 150;
  const float = (i) => (frame > DONE ? Math.sin((turn(frame) * 3 + i / 8) * Math.PI * 2) * 4 : 0);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={1200} h={170} size={76} frame={frame} />
      <div style={{ position: 'absolute', right: 0, top: 40, display: 'flex', alignItems: 'center', gap: 14, ...up(frame, 6, 18, 10) }}>
        <BrandLogo collab={collab} size={84} bg={ac} ink={onColor(ac)} radius={Math.min(T.radius, 24)} />
      </div>
      {list.map((c, i) => {
        const P = partOf(L, `chip-${i + 1}`, `${c} tile`, 'color shape');
        const r = Math.floor(i / cols);
        const k = i % cols;
        return (
          <div key={i} {...P.attrs} style={{ position: 'absolute', left: k * (tw + 20), top: 250 + r * (th + 20) + float(i), width: tw, height: th, borderRadius: P.rad, background: P.own || (T.soft === '#ffffff' ? '#ffffff' : T.soft), display: 'flex', alignItems: 'center', gap: 18, padding: '0 26px', boxShadow: T.dark ? 'none' : '0 10px 30px rgba(0, 0, 0, 0.06)', scale: String(Math.max(0, pop(frame, at(i, list.length, 12, 20, 5), 20))) }}>
            <span style={{ width: 64, height: 64, flex: 'none', borderRadius: Math.min(P.rad, 20), background: '#ffffff', display: 'grid', placeItems: 'center', boxShadow: '0 0 0 1px rgba(0,0,0,0.06)' }}>
              <Icon id={iconAt(cue.chipIcons, i, 'Link')} size={34} color="#111111" />
            </span>
            <span style={{ fontFamily: T.body, fontSize: 28, fontWeight: 600, color: P.own ? P.onAc : T.dark ? T.ink : T.cardInk === '#ffffff' ? T.ink : T.cardInk, lineHeight: 1.15 }}>{c}</span>
          </div>
        );
      })}
    </>
  );
}

// ---------- call to action ----------

const PERIOD = { month: '/ month', year: '/ year', once: 'one time' };
function Pricing({ T, cue, L, extra, frame }) {
  // two or three plans go side by side; one plan keeps the single card
  if ((extra?.plans?.length || 0) > 1) return <PricingRow T={T} cue={cue} L={L} extra={extra} frame={frame} />;
  if (extra?.plans?.length === 1) extra = { ...extra, ...extra.plans[0] };
  const { ac } = accentOf(T, L);
  const P = partOf(L, 'card', 'Pricing card', 'color shape');
  const bg = P.own || (T.dark ? T.card : T.card);
  const ink = P.own ? P.onAc : T.cardInk;
  const price = Number(extra?.price) || 0;
  // the accent stands out on the card, or the card's text colour takes its place
  const hi = /^#[0-9a-f]{6}$/i.test(bg) && contrast(ac, bg) < 2.2 ? ink : ac;
  const features = extra?.features?.length ? extra.features : ['Everything in the plan', 'Set up for you', 'Cancel any time'];
  const t = ease(frame, 6, 26);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={820} h={330} size={92} frame={frame} />
      <Body T={T} text={cue.body} x={0} y={410} w={780} h={220} frame={frame} />
      <div {...P.attrs} data-vote="0" data-vote-label={extra?.plan || 'This plan'} style={{ position: 'absolute', left: 960, top: 0, width: 740, height: H, borderRadius: Math.max(P.rad, 12), background: bg, color: ink, overflow: 'hidden', opacity: t, translate: `0px ${(1 - t) * 50}px`, boxShadow: T.dark ? 'none' : '0 30px 80px rgba(0, 0, 0, 0.16)' }}>
        <div style={{ position: 'absolute', left: 52, top: 46, right: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: T.small, fontSize: 24, fontWeight: 600, letterSpacing: T.smallUpper ? '0.08em' : 0, textTransform: T.smallUpper ? 'uppercase' : 'none', opacity: 0.8 }}>{clean(extra?.plan) || 'Growth'}</span>
          <span style={{ padding: '8px 18px', borderRadius: T.pill, background: hi, color: onColor(hi), fontFamily: T.body, fontSize: 18, fontWeight: 700 }}>Recommended</span>
        </div>
        <div style={{ position: 'absolute', left: 52, top: 110, display: 'flex', alignItems: 'baseline', gap: 14 }}>
          <span style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: 132, lineHeight: 1 }}>{counted({ value: price, prefix: extra?.currency ?? '$' }, frame, 12, 40)}</span>
          <span style={{ fontFamily: T.body, fontSize: 26, opacity: 0.7 }}>{PERIOD[extra?.period || 'month']}</span>
        </div>
        {clean(extra?.terms) && (
          <div style={{ position: 'absolute', left: 52, right: 52, top: 252, fontFamily: T.body, fontSize: 22, lineHeight: 1.3, opacity: 0.68 * ease(frame, 20, 16), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{clean(extra.terms)}</div>
        )}
        <div style={{ position: 'absolute', left: 52, right: 52, top: clean(extra?.terms) ? 318 : 290, display: 'grid', gap: 18 }}>
          {features.slice(0, clean(extra?.terms) ? 4 : 5).map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 16, fontFamily: T.body, fontSize: 26, lineHeight: 1.2, ...up(frame, at(i, features.length, 24, 16, 6), 16, 8) }}>
              <span style={{ width: 32, height: 32, flex: 'none', borderRadius: 999, background: rgba(hi, 0.22), display: 'grid', placeItems: 'center' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f}</span>
            </div>
          ))}
        </div>
        <CtaButton label={buttonLabel(cue)} frame={frame} x={52} y={H - 120} start={34} bg={hi} ink={onColor(hi)} radius={T.pill} font={T.body} size={26} L={L} />
      </div>
    </>
  );
}

// Two or three plans in a row; the recommended one is highlighted and carries the button.
function PricingRow({ T, cue, L, extra, frame }) {
  const { ac } = accentOf(T, L);
  const plans = extra.plans;
  const n = plans.length;
  const gap = 24;
  // real pricing cards: taller than wide, a fixed width, side by side
  const cw = n === 3 ? 400 : 460;
  let star = plans.findIndex((p) => p.featured);
  if (star < 0) star = n === 3 ? 1 : n - 1;
  const top = 180;
  const ch = H - top;
  const G = partOf(L, 'plans', 'Pricing cards', 'move');
  const btnBg = /^#[0-9a-f]{6}$/i.test(T.card) && contrast(ac, T.card) < 2.2 ? T.cardInk : ac;
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={36} w={1500} h={140} size={72} frame={frame} />
      {/* the cards are one piece: they move and resize together (double-click a card to style it alone) */}
      <div {...G.attrs} data-group="lock" style={{ position: 'absolute', left: 0, top, width: n * cw + (n - 1) * gap, height: ch }}>
        {plans.map((p, i) => {
          const hot = i === star;
          const P = partOf(L, `plan-${i + 1}`, `${p.plan} card`, 'color shape');
          const bg = P.own || (hot ? T.card : T.dark ? 'rgba(255, 255, 255, 0.06)' : T.soft === '#ffffff' ? '#ffffff' : T.soft);
          const ink = P.own ? P.onAc : hot ? T.cardInk : T.ink;
          const hi = /^#[0-9a-f]{6}$/i.test(bg) && contrast(ac, bg) < 2.2 ? ink : ac;
          const st = at(i, n, 8, 24, 7);
          const t = ease(frame, st, 24);
          const features = p.features?.length ? p.features : [];
          return (
            <div key={i} data-vote={i} data-vote-label={p.plan} style={{ position: 'absolute', left: i * (cw + gap), top: 0, width: cw, height: ch, borderRadius: Math.max(P.rad, 12), background: bg, color: ink, overflow: 'hidden', opacity: t, translate: `0px ${(1 - t) * 50}px`, scale: hot ? String(1 + 0.02 * ease(frame, st + 16, 20)) : '1', boxShadow: hot ? (T.dark ? 'none' : '0 30px 70px rgba(0, 0, 0, 0.18)') : T.dark ? `inset 0 0 0 1.5px ${rgba(T.ink, 0.15)}` : '0 10px 30px rgba(0, 0, 0, 0.06)' }}>
              <div style={{ position: 'absolute', left: 40, right: 40, top: 34, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontFamily: T.small, fontSize: 22, fontWeight: 600, letterSpacing: T.smallUpper ? '0.08em' : 0, textTransform: T.smallUpper ? 'uppercase' : 'none', opacity: 0.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.plan}</span>
                {hot && <span style={{ padding: '6px 14px', borderRadius: T.pill, background: hi, color: onColor(hi), fontFamily: T.body, fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap' }}>Recommended</span>}
              </div>
              <div style={{ position: 'absolute', left: 40, right: 30, top: 86, display: 'flex', alignItems: 'baseline', gap: 10, whiteSpace: 'nowrap' }}>
                <span style={{ fontFamily: T.head, fontWeight: T.headWeight, letterSpacing: T.headTrack, fontSize: n === 3 ? 76 : 92, lineHeight: 1 }}>{counted({ value: p.price, prefix: extra.currency ?? '$' }, frame, st + 4, 36)}</span>
                <span style={{ fontFamily: T.body, fontSize: 22, opacity: 0.7 }}>{PERIOD[extra.period || 'month']}</span>
              </div>
              {p.terms && (
                <div style={{ position: 'absolute', left: 40, right: 30, top: n === 3 ? 172 : 196, fontFamily: T.body, fontSize: 18, lineHeight: 1.3, opacity: 0.68 * ease(frame, st + 10, 16), overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{p.terms}</div>
              )}
              <div style={{ position: 'absolute', left: 40, right: 32, top: (n === 3 ? 190 : 206) + (p.terms ? (p.terms.length > (n === 3 ? 32 : 40) ? 58 : 34) : 0), display: 'grid', gap: 12 }}>
                {features.slice(0, hot && p.terms ? (p.terms.length > (n === 3 ? 32 : 40) ? 3 : 4) : 5).map((f, j) => (
                  <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: T.body, fontSize: 22, lineHeight: 1.2, ...up(frame, st + 14 + j * 3, 14, 6) }}>
                    <span style={{ width: 26, height: 26, flex: 'none', borderRadius: 999, background: rgba(hot ? hi : ac, 0.22), display: 'grid', placeItems: 'center' }}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                    </span>
                    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {/* the button sits on the recommended plan */}
        <CtaButton label={buttonLabel(cue)} frame={frame} x={star * (cw + gap) + 40} y={ch - 92} start={40} bg={btnBg} ink={onColor(btnBg)} radius={T.pill} font={T.body} size={24} L={L} />
      </div>
    </>
  );
}

const fmtSlot = (s) => {
  const d = new Date(`${s}:00`);
  if (Number.isNaN(d.getTime())) return { day: s, time: '' };
  return {
    day: new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(d),
    time: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(d),
  };
};
function Booking({ T, cue, L, extra, frame }) {
  const { ac } = accentOf(T, L);
  const P = partOf(L, 'card', 'Booking card', 'color shape');
  const bg = P.own || (T.dark ? 'rgba(255, 255, 255, 0.06)' : T.soft === '#ffffff' ? '#ffffff' : T.soft);
  const ink = P.own ? P.onAc : T.ink;
  const slots = (extra?.slots?.length ? extra.slots : []).map(fmtSlot);
  const shown = slots.length ? slots : [{ day: 'Tue', time: '10:00 AM' }, { day: 'Wed', time: '2:00 PM' }, { day: 'Thu', time: '11:30 AM' }];
  const pickAt = 44;
  const t = ease(frame, 6, 26);
  return (
    <>
      <Eyebrow T={T} text={cue.eyebrow} frame={frame} />
      <Headline T={T} text={cue.title} x={0} y={40} w={820} h={330} size={92} frame={frame} />
      <Body T={T} text={cue.body} x={0} y={410} w={780} h={220} frame={frame} />
      <div {...P.attrs} style={{ position: 'absolute', left: 960, top: 20, width: 740, height: H - 40, borderRadius: Math.max(P.rad, 12), background: bg, color: ink, opacity: t, translate: `0px ${(1 - t) * 40}px`, boxShadow: T.dark ? `inset 0 0 0 1.5px ${rgba(T.ink, 0.15)}` : '0 30px 80px rgba(0, 0, 0, 0.1)' }}>
        <div style={{ position: 'absolute', left: 48, top: 40, display: 'flex', alignItems: 'center', gap: 14, fontFamily: T.body, fontSize: 28, fontWeight: 600 }}>
          <Icon id="CalendarCheck" size={30} color={ink} /> Pick a time
          <span style={{ padding: '6px 16px', borderRadius: T.pill, background: rgba(ac, 0.18), fontSize: 20, fontWeight: 600 }}>{extra?.length || 30} min{extra?.zone ? `, ${extra.zone}` : ''}</span>
        </div>
        {shown.map((s, i) => {
          // in a call the slot the guest picked lights up; elsewhere the first slot plays a demo pick
          const live = Number.isInteger(cue.live?.slot);
          const picked = live ? i === cue.live.slot : i === 0 && frame >= pickAt;
          return (
            <div key={i} data-slot={i} data-slot-label={`${s.day} ${s.time}`.trim()} style={{ position: 'absolute', left: 48, right: 48, top: 120 + i * 104, height: 86, borderRadius: Math.min(T.pill, 43), display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 32px', background: picked ? ac : 'transparent', color: picked ? onColor(ac) : ink, boxShadow: picked ? 'none' : `inset 0 0 0 2px ${rgba(ink, 0.18)}`, fontFamily: T.body, fontSize: 28, ...up(frame, 14 + i * 6, 18, 12) }}>
              <span style={{ fontWeight: 600 }}>{s.day}</span>
              <span>{s.time}</span>
            </div>
          );
        })}
        <CtaButton label={buttonLabel(cue)} frame={frame} x={48} y={H - 160} start={50} bg={ac} ink={onColor(ac)} radius={T.pill} font={T.body} size={26} L={L} />
      </div>
    </>
  );
}

const STYLES = { statement: Statement, quote: Quote, ring: Ring, compare: Compare, timeline: Timeline, checklist: Checklist, hbars: HBars, donut: Donut, grid: Grid, pricing: Pricing, booking: Booking };

export function VariantContent({ variant, cue, T, L, collab, frame }) {
  const S = STYLES[variant];
  if (!S) return null;
  return (
    <div data-variant={variant} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, color: T.ink, fontFamily: T.body }}>
      <S T={T} cue={cue} L={L} collab={collab} extra={cue.extra || null} frame={frame} />
    </div>
  );
}
