// One slide in a presentation mode. Each mode is one Figma template (Decode,
// Editorial, Voice of Customer, Infographic, Product review) with its own layout family: a full-bleed Background plus Content
// drawn on the fixed CANVAS (see layout.js), which is fitted into the safe
// area. In a call the safe area stops above the camera tile, guests and dock.
import React, { useId } from 'react';
import { AbsoluteFill, Img, useCurrentFrame, useVideoConfig } from 'remotion';
import * as Decode from './templates/DecodeTemplate';
import * as Editorial from './templates/EditorialTemplate';
import * as Voice from './templates/VoiceTemplate';
import * as Infographic from './templates/InfographicTemplate';
import * as Product from './templates/MobileTemplate';
import * as Bell from './templates/BellTemplate';
import { visualKind } from './registry';
import { VariantContent } from './library/Library';
import { Layers, PlacedStyles } from './library/Layers';
import { themeFor } from './library/themes';
import { lookKit } from './templates/helpers';
import { variantOf } from '../presentation/variants';
import { CallChrome } from './CallChrome';
import { INTER } from './fonts';
import { ease } from './motion';
import { CALL_BOX, CANVAS } from './layout';

// One Figma template per mode (see presentation/modes.js).
const LAYOUTS = { sales: Decode, creativity: Editorial, analytics: Voice, data: Infographic, innovation: Product, bell: Bell };
// Whether the call overlays sit on a dark slide (the product review alternates).
const DARK = {
  sales: () => false,
  creativity: () => false,
  analytics: () => true,
  data: () => false,
  bell: () => false,
  innovation: (kind, index) => (kind === 'title' && index === 0) || kind === 'cta' || kind === 'orbit',
};
const DEFAULT_THEME = { primary: '#c75d28', accent: '#1d4ed8', secondary: '#d77c32' };
const hex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

// The room describes its overlays as copy and visual margins; the canvas only
// needs the box they leave free.
const boxFrom = (safe) => {
  if (!safe || !('copyTop' in safe)) return safe;
  return {
    top: Math.max(CALL_BOX.top, safe.copyTop || 0, safe.visTop || 0),
    bottom: Math.max(CALL_BOX.bottom, safe.copyBottom || 0, safe.visBottom || 0),
    right: Math.max(CALL_BOX.right, safe.visRight || 0),
  };
};

export function ModeSlide({ cue, mode = 'analytics', theme = null, collab = null, index = 0, total = 1, outline = [], layout = 'stage', safe = null, chrome = null, still = false }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const L = LAYOUTS[mode] || Decode;
  const colors = {
    primary: hex(theme?.primary) ? theme.primary : DEFAULT_THEME.primary,
    accent: hex(theme?.accent) ? theme.accent : DEFAULT_THEME.accent,
    secondary: hex(theme?.secondary) ? theme.secondary : DEFAULT_THEME.secondary,
  };
  const box = layout === 'call'
    ? (() => { const s = { ...CALL_BOX, ...(boxFrom(safe) || {}) }; return { x: s.left, y: s.top, w: width - s.left - s.right, h: height - s.top - s.bottom }; })()
    : { x: (width - CANVAS.w) / 2, y: (height - CANVAS.h) / 2, w: CANVAS.w, h: CANVAS.h };
  const k = Math.max(0.3, Math.min(1, box.w / CANVAS.w, box.h / CANVAS.h));
  const left = box.x + (box.w - CANVAS.w * k) / 2;
  const top = box.y + (box.h - CANVAS.h * k) / 2;
  const kind = cue ? visualKind(cue) : 'title';
  const showCollab = Boolean(collab) && (index === 0 || index === total - 1);
  // a style from the library replaces the template's own layout for this slide
  // (only when the slide shows its own type, not a fallback title)
  const variant = cue && kind === cue.kind ? variantOf(cue) : 'default';
  const T = themeFor(mode, kind, index);
  // scopes this slide's hand edits (moved, resized, hidden pieces) to this slide only
  const scope = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (variant === 'page' && cue.extra?.page) {
    // an uploaded slide, exactly as designed: as large as the free area allows
    const ratio = cue.extra.ratio || 16 / 9;
    const free = layout === 'call' ? box : { x: 0, y: 0, w: width, h: height };
    const w = Math.min(free.w, free.h * ratio);
    const h = w / ratio;
    return (
      <AbsoluteFill data-scope={scope} style={{ background: layout === 'call' ? '#eceef6' : '#ffffff', overflow: 'hidden', fontFamily: INTER }}>
        <div data-variant="page" style={{ position: 'absolute', left: free.x + (free.w - w) / 2, top: free.y + (free.h - h) / 2, width: w, height: h, opacity: ease(frame, 0, 12), borderRadius: layout === 'call' ? 22 : 0, overflow: 'hidden', background: '#ffffff', boxShadow: layout === 'call' ? '0 24px 70px rgba(18, 20, 42, 0.16)' : 'none' }}>
          <Img src={cue.extra.page} alt={cue.title || 'Slide'} style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>
        {chrome && <CallChrome tk={{ dark: false }} theme={colors} chrome={chrome} width={width} height={height} frame={frame} />}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill data-scope={scope} style={{ fontFamily: INTER, fontWeight: 400, fontSize: 16, fontStyle: 'normal', lineHeight: 'normal', letterSpacing: 'normal', textAlign: 'left', textTransform: 'none', whiteSpace: 'normal', overflow: 'hidden' }}>
      <L.Background colors={colors} width={width} height={height} frame={frame} kind={cue ? visualKind(cue) : 'title'} index={index} total={total} />
      {cue?.look?.bg && <div style={{ position: 'absolute', inset: 0, background: cue.look.bg }} />}
      {cue && (
        <div style={{ position: 'absolute', left, top, width: CANVAS.w, height: CANVAS.h, transformOrigin: '0 0', scale: String(k) }}>
          {variant !== 'default'
            ? <VariantContent variant={variant} cue={cue} T={T} L={lookKit(cue.look, T.accent, T.radius)} collab={collab} frame={frame} />
            : <L.Content cue={cue} kind={kind} colors={colors} collab={collab} showCollab={showCollab} index={index} total={total} outline={outline} frame={frame} still={still} />}
          <Layers layers={cue.look?.layers} T={T} accent={cue.look?.color || colors.primary} frame={frame} />
          <PlacedStyles scope={scope} look={cue.look} />
        </div>
      )}
      {chrome && <CallChrome tk={{ dark: (DARK[mode] || DARK.sales)(kind, index) }} theme={colors} chrome={chrome} width={width} height={height} frame={frame} />}
    </AbsoluteFill>
  );
}
