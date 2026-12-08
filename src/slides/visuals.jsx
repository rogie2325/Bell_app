// The right-hand visual for each cue kind, drawn in the 1920 x 1080 design box.
// Motion is SaaS style (springy pops, lines that draw, values that count up),
// and every element settles exactly where the Figma frame has it.
import React, { useId, useState } from 'react';
import { Img } from 'remotion';
import { INTER, SERIF } from './fonts';
import Icon from './Icon';
import { CURVES } from './tokens';
import { bez, ease, ping, pop, rise, turn } from './motion';
import { rgba } from './color';

const abs = (x, y, w, h, style) => ({ position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, ...style });

function Disc({ x, y, d, bg, shadow, stroke, strokeW, scale = 1, opacity = 1, children }) {
  return (
    <div style={abs(x, y, d, d, {
      borderRadius: '50%', background: bg, boxShadow: [stroke ? `inset 0 0 0 ${strokeW}px ${stroke}` : null, shadow && shadow !== 'none' ? shadow : null].filter(Boolean).join(', ') || 'none',
      display: 'grid', placeItems: 'center', scale: String(scale), opacity,
    })}>
      {children}
    </div>
  );
}

function Svg({ children }) {
  return <svg width="1920" height="1080" viewBox="0 0 1920 1080" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} aria-hidden="true">{children}</svg>;
}

const drawProps = (t) => ({ pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - t });
// SVG ids must be unique per page (many slides render at once in the filmstrip).
const useSvgId = () => `s${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

// One soft pulse that swells out of a disc and fades (filled, never an outline).
function Ping({ x, y, d, color, frame, start }) {
  const p = ping(frame, start, 32);
  if (p.opacity <= 0.001) return null;
  const size = d * (1 + p.t * 0.9);
  return <div style={abs(x, y, size, size, { borderRadius: '50%', background: color, opacity: p.opacity * 2 })} />;
}

// A soft filled halo behind a disc.
function Halo({ x, y, d, color, frame, start }) {
  const t = pop(frame, start, 30, 17);
  return <div style={abs(x, y, d, d, { borderRadius: '50%', background: color, scale: String(0.55 + 0.45 * t), opacity: Math.min(1, t) })} />;
}

// ---------- title / problem: icon medallion inside drawn rings ----------
export function Medallion({ tk, g, cue, frame }) {
  const G = g.title;
  const { cx, cy } = g;
  const discP = pop(frame, 12, 24);
  const iconT = ease(frame, 22, 16);
  return (
    <>
      <Halo x={cx} y={cy} d={G.r1} color={tk.halo[0]} frame={frame} start={6} />
      <Halo x={cx} y={cy} d={G.r2} color={tk.halo[1]} frame={frame} start={10} />
      <Ping x={cx} y={cy} d={G.disc} color={tk.pulse} frame={frame} start={34} />
      <Disc x={cx} y={cy} d={G.disc} bg={tk.disc.bg} shadow={tk.disc.shadow} scale={discP}>
        <Icon id={cue.icon || 'Sparkles'} size={G.icon} color={tk.disc.icon} style={{ opacity: iconT, scale: String(0.7 + 0.3 * iconT) }} />
      </Disc>
    </>
  );
}

// ---------- flow: numbered steps joined by dotted arcs ----------
export function Steps({ tk, g, geoKey, cue, frame }) {
  const S = g.steps;
  const steps = (cue.steps || []).slice(0, 6);
  const n = steps.length;
  const spacing = S.spacing * (n <= 4 ? 1 : n === 5 ? 0.84 : 0.7);
  const labelW = Math.min(S.label, spacing - 8);
  const pts = steps.map((_, i) => [S.cx + (i - (n - 1) / 2) * spacing, i % 2 === 0 ? S.yDown : S.yUp]);
  const curves = CURVES[geoKey] || CURVES.A;
  const k = spacing / S.spacing;
  const hop = S.yDown - S.yUp;
  const segs = pts.slice(0, -1).map((p0, i) => {
    const c = i % 2 === 0 ? curves.down : curves.up;
    const dir = i % 2 === 0 ? -1 : 1;
    const p3 = [p0[0] + spacing, p0[1] + dir * hop];
    return [p0, [p0[0] + c[0] * k, p0[1] + c[1]], [p0[0] + c[2] * k, p0[1] + c[3]], p3];
  });
  const num = tk.steps.num;
  const uid = useSvgId();
  return (
    <>
      <Svg>
        {segs.map(([a, b, c, d], i) => {
          const t = ease(frame, 18 + i * 8, 16);
          const path = `M ${a[0]} ${a[1]} C ${b[0]} ${b[1]} ${c[0]} ${c[1]} ${d[0]} ${d[1]}`;
          return (
            <g key={i}>
              <mask id={`${uid}m${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1080">
                <path d={path} fill="none" stroke="#fff" strokeWidth="12" {...drawProps(t)} />
                <circle cx={a[0]} cy={a[1]} r={S.disc / 2 + 6} fill="#000" />
                <circle cx={d[0]} cy={d[1]} r={S.disc / 2 + 6} fill="#000" />
              </mask>
              <path d={path} fill="none" stroke={tk.steps.connector} strokeWidth={tk.steps.connW} strokeLinecap="round" strokeDasharray={tk.steps.dash} mask={`url(#${uid}m${i})`} />
            </g>
          );
        })}
      </Svg>
      {S.pulses && segs.map((s, i) => {
        const t = ease(frame, 18 + i * 8, 16);
        if (t <= 0) return null;
        const [x, y] = bez(...s, 0.5 * t);
        return <div key={`p${i}`} style={abs(x, y, 14, 14, { borderRadius: '50%', background: tk.steps.pulse, opacity: Math.min(1, t * 3) })} />;
      })}
      {pts.map(([x, y], i) => {
        const p = pop(frame, 12 + i * 8, 22);
        const last = i === n - 1;
        const down = i % 2 === 0;
        const lab = rise(frame, 16 + i * 8, 16, down ? 14 : -14);
        return (
          <React.Fragment key={i}>
            {S.ring > 0 && <div style={abs(x, y, S.ring, S.ring, { borderRadius: '50%', boxShadow: `inset 0 0 0 2px ${tk.steps.ring}`, scale: String(0.7 + 0.3 * p), opacity: Math.min(1, p) })} />}
            {last
              ? <Disc x={x} y={y} d={S.disc} bg={tk.disc.bg} shadow={tk.steps.lastShadow} scale={p}><Icon id={cue.stepIcons?.[i] || 'Trophy'} size={S.icon} color="#ffffff" /></Disc>
              : <Disc x={x} y={y} d={S.disc} bg={tk.sat.fill} shadow={tk.sat.shadow === 'none' ? null : tk.sat.shadow} stroke={tk.sat.stroke} strokeW={S.discStroke} scale={p}><Icon id={cue.stepIcons?.[i] || 'CircleCheck'} size={S.icon} color={tk.sat.icon} /></Disc>}
            <div style={{
              position: 'absolute', left: x - labelW / 2, width: labelW, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: S.labelGap, textAlign: 'center',
              ...(down ? { top: y + S.numDown } : { bottom: 1080 - (y - S.numDown) }), ...lab,
            }}>
              <span style={{ fontFamily: num.serif ? SERIF : INTER, fontStyle: num.serif ? 'italic' : 'normal', fontWeight: num.serif ? 400 : 700, fontSize: num.size, lineHeight: `${S.numH}px`, letterSpacing: num.serif ? 0 : '0.1em', color: num.color }}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: tk.steps.label.size, lineHeight: tk.steps.label.lh, color: tk.steps.label.color }}>{steps[i]}</span>
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
}

// ---------- stat: ring gauge around a medallion ----------
export function Gauge({ tk, g, cue, frame }) {
  const G = g.gauge;
  const { cx, cy } = g;
  const v = Number(cue.stat?.value);
  // a percent stat fills the ring to its value (0% is empty); other stats get a decorative sweep
  const pct = cue.stat?.suffix?.trim() === '%' && Number.isFinite(v) ? Math.min(1, Math.max(0, v / 100)) : 0.8;
  const thick = G.d * 0.05;
  const r = G.d / 2 - thick / 2;
  const sweep = ease(frame, 14, 42) * pct;
  const discP = pop(frame, 12, 24);
  const dashT = ease(frame, 16, 30);
  const id = `${useSvgId()}g`;
  return (
    <>
      <Svg>
        <defs>
          <linearGradient id={id} x1={cx - G.d / 2 + G.d * 0.143} y1={cy - G.d / 2 + G.d * 0.143} x2={cx - G.d / 2 + G.d * 0.857} y2={cy - G.d / 2 + G.d * 0.857} gradientUnits="userSpaceOnUse" gradientTransform={`rotate(90 ${cx} ${cy})`}>
            <stop offset="0" stopColor={tk.gauge.from} /><stop offset="1" stopColor={tk.gauge.to} />
          </linearGradient>
        </defs>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={tk.gauge.track} strokeWidth={thick} opacity={ease(frame, 6, 16)} />
        {sweep > 0.0005 && <circle cx={cx} cy={cy} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={thick} pathLength="1" strokeDasharray={`${sweep} ${1 - sweep + 0.001}`} transform={`rotate(-90 ${cx} ${cy})`} />}
        {G.dashed > 0 && <circle cx={cx} cy={cy} r={G.dashed / 2} fill="none" stroke={tk.gauge.dashed} strokeWidth="2" strokeDasharray="4 10" opacity={dashT} transform={`rotate(${(1 - dashT) * -60} ${cx} ${cy})`} />}
      </Svg>
      <Disc x={cx} y={cy} d={G.disc} bg={tk.disc.bg} shadow={tk.disc.shadow} scale={discP}>
        <Icon id={cue.icon || 'TrendingUp'} size={G.icon} color={tk.disc.icon} />
      </Disc>
    </>
  );
}

// ---------- orbit: what the product connects to ----------
export function Orbit({ tk, g, cue, frame, collab }) {
  const G = g.orbit;
  const { cx, cy } = g;
  // two rings hold six items cleanly; more would stack labels on neighbouring discs
  const items = (cue.chips || []).slice(0, 6);
  const n = Math.max(items.length, 1);
  const t1 = ease(frame, 10, 32);
  const t2 = ease(frame, 14, 32);
  const centerP = pop(frame, 12, 24);
  // after the entrance the whole ring turns slowly around the product
  const spin = 2 * Math.PI * turn(frame);
  const placed = items.map((label, i) => {
    const a = ((-151 + (i * 360) / n) * Math.PI) / 180 + spin;
    const ring = i % 2 === 0 ? G.outer : G.inner;
    const depth = Math.sin(a); // -1 far side (top), 1 near side (bottom)
    return { label, icon: cue.chipIcons?.[i] || 'Sparkles', x: cx + (ring[0] / 2) * Math.cos(a), y: cy + (ring[1] / 2) * Math.sin(a), depth, back: depth < 0 };
  });
  const o = tk.orbit;
  return (
    <>
      <Svg>
        <ellipse cx={cx} cy={cy} rx={G.outer[0] / 2} ry={G.outer[1] / 2} fill="none" stroke={o.outer} strokeWidth={o.outerW} transform={`rotate(180 ${cx} ${cy})`} {...drawProps(t1)} />
        <ellipse cx={cx} cy={cy} rx={G.inner[0] / 2} ry={G.inner[1] / 2} fill="none" stroke={o.inner} strokeWidth={o.innerW} {...drawProps(t2)} />
      </Svg>
      {/* items on the far side pass behind the product */}
      {placed.map((it, i) => it.back && <Satellite key={i} it={it} i={i} tk={tk} G={G} cx={cx} cy={cy} frame={frame} />)}
      <Disc x={cx} y={cy} d={G.center} bg={tk.disc.bg} shadow={tk.disc.shadow} scale={centerP}>
        <ProductMark logo={collab?.sellerLogo} size={G.center} fallback={<Icon id={cue.icon || 'Link'} size={G.centerIcon} color={tk.disc.icon} />} />
      </Disc>
      {placed.map((it, i) => !it.back && <Satellite key={i} it={it} i={i} tk={tk} G={G} cx={cx} cy={cy} frame={frame} />)}
      {placed.map((it, i) => {
        if (it.back) return null;
        // a data packet travels in to the product once, then is gone
        const t = ease(frame, 44 + i * 3, 18);
        if (t <= 0 || t >= 1) return null;
        const x = it.x + (cx - it.x) * t;
        const y = it.y + (cy - it.y) * t;
        return <div key={`d${i}`} style={abs(x, y, 10, 10, { borderRadius: '50%', background: tk.steps.pulse, opacity: Math.sin(Math.PI * t) })} />;
      })}
    </>
  );
}

// The presenter's product logo fills the centre disc (the gradient shows as a
// ring around it); the cue icon is used when there is no logo.
function ProductMark({ logo, size, fallback }) {
  const [broken, setBroken] = useState(false);
  if (!logo || broken) return fallback;
  const inner = Math.round(size * 0.9);
  return (
    <span style={{ width: inner, height: inner, borderRadius: '50%', background: '#ffffff', display: 'block', overflow: 'hidden' }}>
      <Img src={logo} onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </span>
  );
}

const mixN = (a, b, t) => a + (b - a) * t;
const smooth = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

function Satellite({ it, i, tk, G, cx, cy, frame }) {
  const p = pop(frame, 18 + i * 4, 24, 14);
  // size, weight and fade follow the item's depth, so nothing jumps as it circles
  const near = smooth(-0.35, 0.35, it.depth);
  const d = mixN(G.back, G.front, near);
  const iconSize = mixN(G.backIcon, G.frontIcon, near);
  const stroke = mixN(G.backStroke, G.frontStroke, near);
  const fade = mixN(0.45, 1, near);
  const x = cx + (it.x - cx) * p;
  const y = cy + (it.y - cy) * p;
  const chip = rise(frame, 26 + i * 4, 16, it.back ? -10 : 10);
  // the name sits under near items and over far ones; it fades out while the item passes the sides
  const label = smooth(0.1, 0.42, Math.abs(it.depth));
  const c = tk.chip;
  return (
    <>
      <Disc x={x} y={y} d={d} bg={tk.sat.fill} shadow={tk.sat.shadow === 'none' ? null : tk.sat.shadow} stroke={tk.sat.stroke} strokeW={stroke} opacity={Math.min(1, p) * fade} scale={0.6 + 0.4 * Math.min(1, p)}>
        <Icon id={it.icon} size={iconSize} color={tk.sat.icon} />
      </Disc>
      <div style={{
        position: 'absolute', left: it.x, ...(it.back ? { bottom: 1080 - (it.y - d / 2 - G.chipGapBack) } : { top: it.y + d / 2 + G.chipGapFront }),
        translate: '-50% 0', height: c.h, padding: `0 ${c.padX}px`, borderRadius: 999, background: c.bg, boxShadow: c.shadow, display: 'flex', alignItems: 'center',
        fontFamily: INTER, fontWeight: 600, fontSize: c.size, color: c.color, whiteSpace: 'nowrap', opacity: chip.opacity * fade * label,
      }}>
        <span style={{ translate: chip.translate }}>{it.label}</span>
      </div>
    </>
  );
}

// ---------- bars: a comparison or plans ----------
export function Bars({ tk, g, cue, frame }) {
  const B = g.bars;
  const items = (cue.items || []).slice(0, 6);
  const n = items.length;
  const avail = B.baseW - 80;
  const natural = n * B.barW + (n - 1) * B.gap;
  const k = natural > avail ? avail / natural : 1;
  const barW = B.barW * k;
  const gap = B.gap * k;
  const total = n * barW + (n - 1) * gap;
  const max = Math.max(...items.map((b) => Number(b.value) || 0), 1);
  const baseT = ease(frame, 8, 16);
  const v = tk.bars.value;
  // labels get the bar's own slot, and wrap, so neighbours never run together
  const labelW = Math.min(210, barW + gap - 10);
  return (
    <>
      <div style={{ position: 'absolute', left: B.cx - B.baseW / 2, top: B.baseY, width: B.baseW, height: B.baseH, borderRadius: 2, background: tk.bars.base, scale: `${baseT} 1` }} />
      {items.map((b, i) => {
        const x = B.cx - total / 2 + i * (barW + gap);
        const h = Math.max(6, (B.maxH * (Number(b.value) || 0)) / max);
        const grow = pop(frame, 14 + i * 6, 26, 15);
        const hh = h * grow;
        const color = b.accent ? tk.bars.accent : tk.bars.main;
        const top = B.baseY - hh;
        const val = ease(frame, 14 + i * 6, 26);
        const lab = rise(frame, 18 + i * 6, 16, 10);
        const finalTop = B.baseY - h;
        const radius = tk.geo === 'C' ? '18px 18px 5px 5px' : '22px 22px 6px 6px';
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: x, top, width: barW, height: hh, borderRadius: radius, background: `linear-gradient(180deg, ${rgba(color, tk.bars.top)}, ${color})`, boxShadow: tk.bars.shadow }} />
            <div style={{
              position: 'absolute', left: x + barW / 2 - 105, width: 210, top: top - B.valueGap - B.valueH, height: B.valueH, display: 'grid', placeItems: 'center',
              fontFamily: v.serif ? SERIF : INTER, fontWeight: v.serif ? 400 : 800, fontSize: v.size * Math.min(1, k + 0.15), color, opacity: val, whiteSpace: 'nowrap',
            }}>{b.display || b.value}</div>
            <div style={{ position: 'absolute', left: x + barW / 2 - labelW / 2, width: labelW, top: B.baseY + B.labelGap, textAlign: 'center', fontFamily: INTER, fontWeight: 600, fontSize: tk.bars.label.size * Math.min(1, k + 0.15), lineHeight: 1.15, color: tk.bars.label.color, overflowWrap: 'break-word', ...lab }}>{b.label}</div>
            {B.chip && b.badge && (() => {
              const cp = pop(frame, 44, 20);
              const c = tk.chip;
              return (
                <div style={{
                  position: 'absolute', left: x + barW / 2, bottom: 1080 - (finalTop - B.valueGap - B.valueH - B.chipGap), translate: '-50% 0', scale: String(cp), opacity: Math.min(1, cp),
                  height: c.h, padding: `0 ${c.padX}px`, borderRadius: 999, background: c.bg, boxShadow: c.shadow, display: 'flex', alignItems: 'center',
                  fontFamily: INTER, fontWeight: 600, fontSize: c.size, color: c.color, whiteSpace: 'nowrap',
                }}>{b.badge}</div>
              );
            })()}
          </React.Fragment>
        );
      })}
    </>
  );
}

// ---------- cta: concentric rings around the ask ----------
export function Rings({ tk, g, cue, frame }) {
  const G = g.cta;
  const { cx, cy } = g;
  const discP = pop(frame, 10, 24);
  return (
    <>
      {G.rings.map((d, i) => <Halo key={i} x={cx} y={cy} d={d} color={tk.halo[i]} frame={frame} start={6 + i * 4} />)}
      <Ping x={cx} y={cy} d={G.disc} color={tk.pulse} frame={frame} start={40} />
      <Disc x={cx} y={cy} d={G.disc} bg={tk.disc.bg} shadow={tk.disc.shadow} scale={discP}>
        <Icon id={cue.icon || 'Handshake'} size={G.icon} color={tk.disc.icon} />
      </Disc>
    </>
  );
}

