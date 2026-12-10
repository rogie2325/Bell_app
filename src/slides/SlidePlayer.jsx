// App-side wrappers around the slide composition: a live player that fills its
// box edge to edge (the composition height follows the box aspect) and a still
// thumbnail of the settled final frame.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Player, Thumbnail } from '@remotion/player';
import { ModeSlide } from './ModeSlide';
import { AMBIENT_DURATION, AMBIENT_START, DURATION, FPS, LAST_FRAME, isAmbientKind } from './motion';
import { compHeightFor } from './layout';
import { visualKind } from './registry';

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// `inputProps` may be a function of the view ({ H, scale, offX, offY }): the
// composition height, how many screen pixels one slide unit takes, and the
// letterbox offsets when the box is taller or wider than the slide can be. It
// lets callers map on-screen overlays (camera tile, guests, dock) into slide units.
export function SlidePlayer({ inputProps, playKey, className, style, component = ModeSlide }) {
  const ref = useRef(null);
  const player = useRef(null);
  const [box, setBox] = useState(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const ready = Boolean(box && box.w > 0 && box.h > 0);
  const H = box ? compHeightFor(box.w, box.h) : 1080;
  const scale = ready ? Math.min(box.w / 1920, box.h / H) : 1;
  const view = { H, scale, offX: box ? (box.w - 1920 * scale) / 2 : 0, offY: box ? (box.h - H * scale) / 2 : 0 };
  const props = typeof inputProps === 'function' ? inputProps(view) : inputProps;
  // Slides whose visual keeps moving (connections circling their product) play
  // the entrance once, then repeat the ambient section without a seam.
  const ambient = Boolean(props?.cue) && isAmbientKind(visualKind(props.cue)) && !reducedMotion();
  useEffect(() => {
    const p = player.current;
    if (!p || !ambient) return undefined;
    const onEnded = () => { p.seekTo(AMBIENT_START); p.play(); };
    p.addEventListener('ended', onEnded);
    return () => p.removeEventListener('ended', onEnded);
  }, [playKey, ambient, ready]);
  return (
    <div ref={ref} className={className} style={{ position: 'absolute', inset: 0, ...style }}>
      {ready && (
        <Player
          key={playKey}
          ref={player}
          component={component}
          inputProps={props}
          durationInFrames={ambient ? AMBIENT_DURATION : DURATION}
          fps={FPS}
          compositionWidth={1920}
          compositionHeight={H}
          style={{ width: box.w, height: box.h }}
          autoPlay
          controls={false}
          loop={false}
          clickToPlay={false}
          doubleClickToFullscreen={false}
          spaceKeyToPlayOrPause={false}
          moveToBeginningWhenEnded={false}
        />
      )}
    </div>
  );
}

export function SlideThumb({ inputProps, width = 150, component = ModeSlide }) {
  return (
    <Thumbnail
      component={component}
      // a thumbnail never needs a live 3D scene (browsers allow only a few at once)
      inputProps={{ ...inputProps, still: true }}
      compositionWidth={1920}
      compositionHeight={1080}
      frameToDisplay={LAST_FRAME}
      durationInFrames={DURATION}
      fps={FPS}
      style={{ width, height: Math.round((width * 9) / 16) }}
    />
  );
}
