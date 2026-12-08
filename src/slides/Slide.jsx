// One presentation slide as a Remotion composition: background, copy column
// and the animated visual, in one of three styles (analytics, creativity,
// innovation). "stage" reproduces the Figma frames; "call" keeps everything
// clear of the call overlays (badges, camera tile, guests, dock).
import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { GEO, tokensFor } from './tokens';
import { Backdrop, Copy, EditorialHeader } from './parts';
import { FOOTPRINT, VISUALS, visualKind } from './registry';
import { CallChrome } from './CallChrome';
import { rise, ease } from './motion';
import { INTER } from './fonts';
import { CALL_SAFE } from './layout';

export function Slide({ cue, mode = 'analytics', theme = null, collab = null, index = 0, total = 1, layout = 'stage', safe = null, chrome = null, header = null }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const tk = useMemo(() => tokensFor(mode, theme), [mode, theme?.primary, theme?.accent, theme?.secondary]); // eslint-disable-line react-hooks/exhaustive-deps
  const colors = useMemo(() => ({ primary: theme?.primary || '#c75d28', accent: theme?.accent || '#1d4ed8' }), [theme?.primary, theme?.accent]);
  if (!cue) return <AbsoluteFill style={{ background: tk.bg }} />;

  const g = GEO[tk.geo];
  const boxTop = (height - 1080) / 2;
  const kind = visualKind(cue);
  const Visual = VISUALS[kind];
  const showCollab = Boolean(collab) && (index === 0 || index === total - 1);
  const inCall = layout === 'call';

  let copyTop = boxTop + tk.copy.centerY - 540;
  let copyH = 1080;
  let k = 1;
  let tx = g.cx;
  let ty = boxTop + g.cy;
  if (inCall) {
    const s = { ...CALL_SAFE, ...(safe || {}) };
    copyTop = s.copyTop;
    copyH = Math.max(200, height - s.copyTop - s.copyBottom);
    const x0 = s.visLeft;
    const x1 = width - s.visRight;
    const y0 = s.visTop;
    const y1 = height - s.visBottom;
    const [fw, fh] = g.card ? [g.card.w, g.card.h] : FOOTPRINT[kind];
    k = Math.max(0.4, Math.min(1, (x1 - x0) / fw, (y1 - y0) / fh));
    tx = (x0 + x1) / 2;
    ty = (y0 + y1) / 2;
  }

  const card = g.card;
  const cardIn = rise(frame, 2, 20, 24);
  return (
    // Reset inherited text styles so host pages (buttons, strips) never leak into the slide.
    <AbsoluteFill style={{ fontFamily: INTER, fontWeight: 400, fontSize: 16, fontStyle: 'normal', lineHeight: 'normal', letterSpacing: 'normal', textAlign: 'left', textTransform: 'none', whiteSpace: 'normal', color: tk.ink, overflow: 'hidden' }}>
      <Backdrop tk={tk} boxTop={boxTop} width={width} height={height} frame={frame} />
      {!inCall && header && <EditorialHeader tk={tk} boxTop={boxTop} left={header.left} page={header.page} frame={frame} />}
      <div style={{ position: 'absolute', left: 0, top: boxTop, width: 1920, height: 1080, transformOrigin: `${g.cx}px ${g.cy}px`, scale: String(k), translate: `${tx - g.cx}px ${ty - boxTop - g.cy}px` }}>
        {card && (
          <div style={{ position: 'absolute', left: card.x, top: card.y, width: card.w, height: card.h, borderRadius: card.r, background: tk.card.bg, boxShadow: tk.card.shadow, opacity: cardIn.opacity, translate: cardIn.translate, scale: String(0.97 + 0.03 * ease(frame, 2, 20)) }} />
        )}
        <Visual tk={tk} g={g} geoKey={tk.geo} cue={cue} frame={frame} collab={collab} />
      </div>
      <Copy tk={tk} cue={cue} collab={collab} showCollab={showCollab} frame={frame} top={copyTop} height={copyH} />
      {chrome && <CallChrome tk={tk} theme={colors} chrome={chrome} width={width} height={height} frame={frame} />}
    </AbsoluteFill>
  );
}
