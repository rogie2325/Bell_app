// The only landing file that imports Remotion and the slide compositions. It is
// always loaded through React.lazy, so the hero never pays for it. It renders
// the app's own ModeSlide in @remotion/player, the same renderer guests see in
// a call, and plays each slide's entrance once (3 s), then holds the frame.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import { ModeSlide } from '../slides/ModeSlide';
import { DURATION, FPS, LAST_FRAME } from '../slides/motion';
import { compHeightFor } from '../slides/layout';

const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// mode: 'play' plays the entrance whenever playKey changes; 'still' shows the
// settled last frame; 'pause' holds wherever it is.
export default function LiveSlide({ inputProps, playKey = 0, mode = 'play', onReady }) {
  const box = useRef(null);
  const player = useRef(null);
  const [size, setSize] = useState(null);
  const ready = Boolean(size && size.w > 0 && size.h > 0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    if (mode === 'pause') { p.pause(); return; }
    if (mode === 'still' || reduce()) { p.pause(); p.seekTo(LAST_FRAME); return; }
    p.seekTo(0);
    p.play();
  }, [playKey, mode, ready]);

  useEffect(() => { if (ready) onReady?.(); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const H = size ? compHeightFor(size.w, size.h) : 1200;
  return (
    <div ref={box} className="lsd-box">
      {ready && (
        <Player
          ref={player}
          component={ModeSlide}
          inputProps={inputProps}
          durationInFrames={DURATION}
          fps={FPS}
          compositionWidth={1920}
          compositionHeight={H}
          style={{ width: size.w, height: size.h }}
          initialFrame={mode === 'still' || reduce() ? LAST_FRAME : 0}
          autoPlay={false}
          controls={false}
          loop={false}
          clickToPlay={false}
          doubleClickToFullscreen={false}
          spaceKeyToPlayOrPause={false}
          moveToBeginningWhenEnded={false}
          acknowledgeRemotionLicense
        />
      )}
    </div>
  );
}
