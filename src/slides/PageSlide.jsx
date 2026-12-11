// A slide from an uploaded presentation. Its own pieces (headline, cards, photos)
// arrive one after another over the empty page, and it settles on the untouched
// original, so the finished slide is exactly what was designed. Without pieces
// the whole picture eases in. See demo/slidePieces.js.
import React from 'react';
import { Img } from 'remotion';
import { SETTLE, ease, pop } from './motion';

const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' };

export function PageSlide({ cue, w, h, frame, still }) {
  const { page, bare, pieces } = cue.extra;
  const original = <Img src={page} alt={cue.title || 'Slide'} style={fill} />;
  if (still || !bare || !pieces?.length) return <div style={{ ...fill, ...(still ? {} : { opacity: ease(frame, 0, 14), scale: String(1.03 - 0.03 * ease(frame, 0, 40)) }) }}>{original}</div>;
  const gap = Math.min(8, 46 / pieces.length);
  const end = 6 + gap * (pieces.length - 1) + 24;
  const settled = ease(frame, Math.min(end, SETTLE - 6), 6);
  return (
    <>
      {/* the empty page still has its logo, footer and page number */}
      <Img src={bare} alt="" style={{ ...fill, opacity: ease(frame, 0, 10) }} />
      {settled < 1 && pieces.map(([x, y, pw, ph], i) => {
        const start = 6 + gap * i;
        const box = { left: (x / 1000) * w, top: (y / 1000) * h, width: (pw / 1000) * w, height: (ph / 1000) * h };
        const line = ph < 190 && pw > ph * 1.2; // a line or two of text slides in; cards and photos rise
        const t = line ? ease(frame, start, 22) : pop(frame, start, 24, 15);
        return (
          <div key={i} style={{ position: 'absolute', ...box, overflow: 'hidden', opacity: ease(frame, start, 12), translate: line ? `${(1 - t) * -46}px 0px` : `0px ${(1 - t) * 54}px`, scale: line ? '1' : String(0.93 + 0.07 * t) }}>
            <Img src={page} alt="" style={{ position: 'absolute', left: -box.left, top: -box.top, width: w, height: h, maxWidth: 'none', display: 'block' }} />
          </div>
        );
      })}
      <div style={{ ...fill, opacity: settled }}>{original}</div>
    </>
  );
}
