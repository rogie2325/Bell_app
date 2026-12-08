// Slide building blocks: backdrop, editorial header, collab badge, eyebrow and
// the copy column (headline, body, big number), all at Figma's 1920 x 1080 sizes.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { Img } from 'remotion';
import { INTER, SERIF } from './fonts';
import { useFontsReady } from './hooks';
import { ease, rise } from './motion';

// Background specks from the Figma light stage (x, y, size, accent?, opacity).
const PARTICLES = [
  [394, 652, 3, 1, 0.31], [152, 339, 7, 0, 0.42], [183, 801, 6, 1, 0.37], [927, 896, 4, 0, 0.23], [327, 656, 4, 0, 0.28],
  [1786, 669, 8, 1, 0.36], [607, 370, 5, 0, 0.3], [621, 745, 6, 0, 0.29], [218, 48, 7, 0, 0.27], [412, 588, 8, 0, 0.21],
  [1139, 730, 8, 1, 0.38], [1040, 1018, 9, 0, 0.32], [934, 817, 7, 0, 0.32], [1425, 861, 5, 0, 0.42], [934, 997, 3, 1, 0.23],
  [1200, 440, 4, 0, 0.23], [1033, 768, 5, 0, 0.37], [979, 368, 9, 1, 0.42], [157, 980, 4, 0, 0.39], [966, 951, 5, 0, 0.4],
  [1026, 19, 3, 0, 0.33], [1263, 612, 7, 1, 0.39], [1564, 965, 4, 0, 0.3], [485, 1051, 9, 0, 0.2], [1255, 346, 8, 1, 0.41],
  [559, 980, 7, 1, 0.25], [807, 251, 8, 1, 0.35], [1862, 1004, 8, 0, 0.26], [350, 65, 7, 0, 0.23], [606, 8, 4, 0, 0.37],
  [1531, 658, 4, 1, 0.3], [1311, 358, 9, 0, 0.36], [869, 46, 8, 1, 0.2], [116, 363, 5, 0, 0.26], [1246, 1029, 4, 1, 0.35],
  [631, 636, 6, 1, 0.22], [1625, 392, 7, 1, 0.27], [758, 174, 4, 0, 0.42], [1231, 906, 8, 0, 0.34], [1431, 358, 9, 0, 0.2],
  [1607, 658, 5, 0, 0.41], [78, 601, 4, 0, 0.36], [1282, 564, 5, 1, 0.4], [915, 328, 5, 0, 0.2], [1338, 38, 7, 0, 0.19],
  [206, 710, 8, 1, 0.43],
];

export function Backdrop({ tk, boxTop, width, height, frame }) {
  const specks = ease(frame, 0, 24);
  return (
    <div style={{ position: 'absolute', inset: 0, background: tk.bg, overflow: 'hidden' }}>
      {tk.glows.map((g, i) => (
        <div key={i} style={{ position: 'absolute', left: g.x, top: boxTop + g.y, width: g.d, height: g.d, borderRadius: '50%', background: g.color, filter: `blur(${g.blur}px)` }} />
      ))}
      {tk.particles && (
        <svg width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: specks }} aria-hidden="true">
          {PARTICLES.map(([x, y, s, a, o], i) => <circle key={i} cx={x + s / 2} cy={boxTop + y + s / 2} r={s / 2} fill={a ? tk.particles.a : tk.particles.p} opacity={o} />)}
        </svg>
      )}
    </div>
  );
}

export function EditorialHeader({ tk, boxTop, left, page, frame }) {
  if (!tk.header) return null;
  const t = ease(frame, 0, 20);
  return (
    <div style={{ position: 'absolute', left: 0, top: boxTop, width: 1920, height: 130, opacity: t }}>
      <div style={{ position: 'absolute', left: 150, top: 72, height: 34, fontFamily: SERIF, fontStyle: 'italic', fontSize: 26, lineHeight: '34px', color: tk.header.color, whiteSpace: 'nowrap' }}>{left}</div>
      <div style={{ position: 'absolute', right: 150, top: 76, height: 27, fontFamily: INTER, fontWeight: 500, fontSize: 22, lineHeight: '27px', letterSpacing: '0.08em', color: tk.header.color }}>{page}</div>
      <div style={{ position: 'absolute', left: 150, top: 120, width: 1620 * ease(frame, 2, 26), height: 2, background: tk.header.rule }} />
    </div>
  );
}

const initials = (name = '') => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function Round({ src, children, style }) {
  const [broken, setBroken] = useState(false);
  return (
    <span style={{ width: 64, height: 64, flex: 'none', borderRadius: '50%', display: 'grid', placeItems: 'center', overflow: 'hidden', ...style }}>
      {src && !broken ? <Img src={src} onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : children}
    </span>
  );
}

export function CollabBadge({ tk, collab, style }) {
  const first = (collab.presenterName || '').split(/\s+/)[0];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 70, whiteSpace: 'nowrap', ...style }}>
      <Round src={collab.presenterPhoto} style={{ background: tk.collab.photo }}>
        <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 22, color: '#ffffff' }}>{initials(collab.presenterName)}</span>
      </Round>
      <span style={{ fontFamily: SERIF, fontSize: 54, lineHeight: '70px', color: tk.collab.name }}>{first}</span>
      <span style={{ fontFamily: INTER, fontSize: 40, lineHeight: '48px', color: tk.collab.cross }}>&times;</span>
      <Round src={collab.prospectLogo} style={{ background: '#ffffff', boxShadow: 'inset 0 0 0 1.5px #dfe3ee' }}>
        <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 22, color: tk.collab.logoInk }}>{initials(collab.prospectName)}</span>
      </Round>
      <span style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 54, lineHeight: '70px', color: tk.collab.prospect }}>{collab.prospectName}</span>
    </div>
  );
}

export function Eyebrow({ tk, text, style }) {
  return (
    <div style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', height: 44, padding: `0 ${tk.eyebrow.padX}px`, borderRadius: 999, background: tk.eyebrow.bg, ...style }}>
      <span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 20, lineHeight: '24px', letterSpacing: '0.09em', textTransform: 'uppercase', color: tk.eyebrow.color, whiteSpace: 'nowrap' }}>{text}</span>
    </div>
  );
}

const fmt = (v, decimals) => new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v);

export function StatNumber({ tk, stat, frame }) {
  const value = Number(stat.value) || 0;
  const decimals = (String(stat.value).split('.')[1] || '').length;
  const shown = value * ease(frame, 22, 36);
  const s = tk.stat;
  const text = `${stat.prefix || ''}${fmt(shown, decimals)}${stat.suffix || ''}`;
  const finalText = `${stat.prefix || ''}${fmt(value, decimals)}${stat.suffix || ''}`;
  return (
    <div style={{ position: 'relative', alignSelf: 'flex-start', ...rise(frame, 18, 16, 18) }}>
      {/* the final value reserves the width so the column never jumps while counting */}
      <span style={{ visibility: 'hidden', display: 'block', fontFamily: s.serif ? SERIF : INTER, fontWeight: s.serif ? 400 : 800, fontStyle: s.italic ? 'italic' : 'normal', fontSize: s.size, lineHeight: s.lh, letterSpacing: s.ls, whiteSpace: 'nowrap' }}>{finalText}</span>
      <span style={{
        position: 'absolute', left: 0, top: 0, display: 'block', fontFamily: s.serif ? SERIF : INTER, fontWeight: s.serif ? 400 : 800, fontStyle: s.italic ? 'italic' : 'normal',
        fontSize: s.size, lineHeight: s.lh, letterSpacing: s.ls, whiteSpace: 'nowrap',
        ...(s.fill ? { backgroundImage: s.fill, backgroundSize: '100% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' } : { color: s.color }),
      }}>{text}</span>
    </div>
  );
}

// The copy column. In a call it must end above the camera tile, so a long
// headline shrinks until everything fits the region (Figma row 3 rule).
export function Copy({ tk, cue, collab, showCollab, frame, top, height }) {
  const boxRef = useRef(null);
  const innerRef = useRef(null);
  const fontsReady = useFontsReady();
  const [fit, setFit] = useState(1);
  const words = String(cue.title || '').split(/\s+/).filter(Boolean);
  const showBody = Boolean(cue.body) && cue.kind !== 'stat';
  const hasStat = cue.kind === 'stat' && cue.stat && Number.isFinite(Number(cue.stat.value));

  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner) return;
    let s = 1;
    box.style.setProperty('--fit', '1');
    for (let i = 0; i < 14 && inner.offsetHeight > box.clientHeight + 0.5; i++) {
      s = Math.round((s - 0.04) * 100) / 100;
      box.style.setProperty('--fit', String(s));
    }
    setFit(s);
  }, [cue.title, cue.body, cue.eyebrow, cue.kind, showCollab, height, fontsReady, tk.id]);

  const h = tk.head;
  return (
    <div ref={boxRef} data-slide-copy="" style={{ position: 'absolute', left: tk.copy.x, top, width: tk.copy.w, height, display: 'flex', flexDirection: 'column', justifyContent: 'center', '--fit': fit }}>
      <div ref={innerRef} data-slide-copy-inner="" style={{ display: 'flex', flexDirection: 'column', gap: tk.copy.gap }}>
        {showCollab && collab?.presenterName && collab?.prospectName && <CollabBadge tk={tk} collab={collab} style={rise(frame, 0, 16, 16)} />}
        {cue.eyebrow && <Eyebrow tk={tk} text={cue.eyebrow} style={rise(frame, 4, 16, 16)} />}
        <div style={{
          fontFamily: h.serif ? SERIF : INTER, fontWeight: h.serif ? 400 : 800, fontSize: `calc(${h.size}px * var(--fit))`, lineHeight: h.lh,
          letterSpacing: h.ls, color: h.color, margin: 0, overflowWrap: 'break-word',
        }}>
          {words.map((w, i) => (
            <React.Fragment key={i}>
              <span style={{ display: 'inline-block', ...rise(frame, 8 + i * 1.6, 18, 34) }}>{w}</span>
              {i < words.length - 1 ? ' ' : null}
            </React.Fragment>
          ))}
        </div>
        {hasStat && <StatNumber tk={tk} stat={cue.stat} frame={frame} />}
        {hasStat && cue.stat.label && (
          <div style={{ fontFamily: INTER, fontSize: tk.statLabel.size, lineHeight: 1.2, color: tk.statLabel.color, maxWidth: tk.statLabel.w, ...rise(frame, 30, 16, 12) }}>{cue.stat.label}</div>
        )}
        {showBody && (
          <div style={{ fontFamily: INTER, fontSize: tk.bodyText.size, lineHeight: tk.bodyText.lh, color: tk.bodyText.color, maxWidth: tk.copy.bodyW, ...rise(frame, 22, 18, 16) }}>{cue.body}</div>
        )}
      </div>
    </div>
  );
}
