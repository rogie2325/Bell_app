// Small components shared by the five Figma templates.
import React, { useRef } from 'react';
import { Img } from 'remotion';
import { useFit } from '../hooks';
import { ease, turn } from '../motion';
import { DONE, clean, initials, partOf, photoStyle, up } from './helpers';

// A box that shrinks its text (via --fit) until the content fits. Size text
// inside with fontSize: `calc(64px * var(--fit))`.
function FitBox({ style, innerStyle, deps = [], min = 0.5, attrs, children }) {
  const box = useRef(null);
  const inner = useRef(null);
  const fit = useFit(box, inner, deps, { min });
  return (
    <div ref={box} {...(attrs || {})} style={{ '--fit': fit, overflow: 'visible', ...style }}>
      <div ref={inner} style={innerStyle}>{children}</div>
    </div>
  );
}

// An absolutely placed box whose text shrinks (var(--fit)) until it fits.
export function Fit({ x, y, w, h, min = 0.45, deps = [], align = 'start', style, innerStyle, attrs, children }) {
  return (
    <FitBox min={min} deps={deps} attrs={attrs}
      style={{ position: 'absolute', left: x, top: y, width: w, height: h, display: 'flex', flexDirection: 'column', justifyContent: align === 'end' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start', ...style }}
      innerStyle={innerStyle}>
      {children}
    </FitBox>
  );
}

// Words rising one after another, so a long headline still reads as one
// sentence while it builds.
export function Rise({ text, frame, start = 6, stagger = 1.4, dur = 18, dist = 24 }) {
  const words = clean(text).split(/\s+/).filter(Boolean);
  return words.map((w, i) => (
    <React.Fragment key={i}>
      <span style={{ display: 'inline-block', ...up(frame, start + i * stagger, dur, dist) }}>{w}</span>
      {i < words.length - 1 ? ' ' : null}
    </React.Fragment>
  ));
}

// The presenter's product logo, or its initials on a plain disc.
export function BrandLogo({ collab, size, bg = '#ffffff', ink = '#111111', radius = '50%', style }) {
  const src = collab?.sellerLogo;
  const name = clean(collab?.sellerName) || clean(collab?.presenterName) || 'You';
  return (
    <span style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', display: 'grid', placeItems: 'center', background: bg, flex: 'none', ...style }}>
      {src
        ? <Img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontWeight: 600, fontSize: Math.round(size * 0.36), color: ink, lineHeight: 1 }}>{initials(name)}</span>}
    </span>
  );
}

// The closing button: it pops in, a pointer glides over and clicks it (the
// press and a ripple), then a soft halo keeps breathing while the slide stays.
export function CtaButton({ label, frame, x, y, start = 30, bg, ink, radius = 999, font, size = 30, weight = 600, upper = false, halo, L }) {
  // the button is its own piece: its colour and corners can be set alone
  const P = L ? partOf(L, 'button', 'Button', 'color shape') : null;
  if (P?.own) { bg = P.own; ink = P.onAc; }
  if (L?.parts?.button?.shape) radius = P.rad;
  const pressAt = start + 30;
  const inT = ease(frame, start, 18);
  const press = frame >= pressAt && frame < pressAt + 8 ? 1 - Math.sin(((frame - pressAt) / 8) * Math.PI) * 0.05 : 1;
  const ripple = ease(frame, pressAt, 22);
  // after the click a thin halo keeps breathing (seamless with the ambient loop)
  const live = frame > DONE ? (Math.sin(turn(frame) * Math.PI * 2 * 12) + 1) / 2 : 0;
  const clicked = frame >= pressAt;
  const spread = !clicked ? 0 : ripple < 1 ? 4 + ripple * 26 : 3 + live * 7;
  const glow = !clicked ? 0 : ripple < 1 ? (1 - ripple) * 0.4 : 0.08 + live * 0.14;
  const cursorT = ease(frame, start + 10, 22);
  const cursorOut = ease(frame, pressAt + 10, 16);
  return (
    <div {...(P?.attrs || {})} style={{ position: 'absolute', left: x, top: y, opacity: inT, translate: `0px ${(1 - inT) * 18}px` }}>
      <div style={{ position: 'relative', display: 'inline-flex' }}>
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: radius, boxShadow: `0 0 0 ${spread}px ${halo || bg}`, opacity: glow }} />
        <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: Math.round(size * 0.45), padding: `${Math.round(size * 0.62)}px ${Math.round(size * 1.15)}px`, borderRadius: radius, background: bg, color: ink, fontFamily: font, fontSize: size, fontWeight: weight, textTransform: upper ? 'uppercase' : 'none', letterSpacing: upper ? '0.08em' : '-0.01em', whiteSpace: 'nowrap', scale: String(press) }}>
          {label}
          <svg width={Math.round(size * 0.85)} height={Math.round(size * 0.85)} viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </span>
        {/* the pointer that presses it */}
        <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', right: -10 + (1 - cursorT) * -90, bottom: -22 + (1 - cursorT) * -60, opacity: cursorT * (1 - cursorOut), filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.25))' }}>
          <path d="M4 2 L4 19 L8.5 14.8 L11.6 21.6 L14.4 20.4 L11.3 13.7 L17.5 13.7 Z" fill="#ffffff" stroke="#111111" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
}

// A photo the presenter added, eased in with a slow push.
export function Photo({ src, x, y, w, h, radius = 0, frame, start = 4, style, attrs, fit }) {
  if (!src) return null;
  const t = ease(frame, start, 30);
  const push = 1.08 - 0.08 * ease(frame, start, 80);
  return (
    <div {...(attrs || {})} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: radius, overflow: 'hidden', opacity: t, ...style }}>
      <Img src={src} style={photoStyle(fit, push)} />
    </div>
  );
}
