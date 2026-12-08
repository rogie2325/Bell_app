// Timing helpers. Every animation is a pure function of the frame, so any frame
// renders the same in the live player, thumbnails and still exports. All
// entrances finish by SETTLE, and the final frame is the Figma design.
import { Easing, interpolate, spring } from 'remotion';

export const FPS = 30;
export const DURATION = 90;
export const SETTLE = 78;
export const LAST_FRAME = DURATION - 1;

const out = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

// 0 -> 1 over [start, start + dur] with a soft expo-out.
export const ease = (frame, start, dur, easing = out) => interpolate(frame, [start, start + dur], [0, 1], { ...clamp, easing });

// A springy 0 -> 1 that lands exactly at start + dur (small overshoot on the way).
export const pop = (frame, start, dur = 22, damping = 13) => spring({ frame: frame - start, fps: FPS, durationInFrames: dur, config: { damping, stiffness: 140, mass: 0.8 } });

// Fade and rise into place.
export const rise = (frame, start, dur = 18, dist = 22) => {
  const t = ease(frame, start, dur);
  return { opacity: t, translate: `0px ${(1 - t) * dist}px` };
};

// One pulse that expands and fades away, gone by the end.
export const ping = (frame, start, dur = 30) => {
  const t = ease(frame, start, dur, Easing.out(Easing.cubic));
  return { t, opacity: frame < start ? 0 : (1 - t) * 0.5 };
};

// Point on a cubic Bezier at t.
export const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
};

// Ambient motion. After the entrance some slides keep moving gently (the
// connections circle their product). The player eases into that speed over
// RAMP frames, then repeats the LOOP section seamlessly.
export const INTRO = DURATION;
export const RAMP = 30;
export const LOOP = 1350; // one full turn every 45 seconds
export const AMBIENT_START = INTRO + RAMP;
export const AMBIENT_DURATION = INTRO + RAMP + LOOP;
// Turns completed at this frame: 0 through the entrance, then easing up to one turn per LOOP.
export const turn = (frame) => {
  const t = frame - INTRO;
  if (t <= 0) return 0;
  if (t < RAMP) return (t * t) / (2 * RAMP * LOOP);
  return (RAMP / 2 + (t - RAMP)) / LOOP;
};
// Which cue visuals keep moving after they settle.
export const isAmbientKind = (kind) => kind === 'orbit' || kind === 'cta';
