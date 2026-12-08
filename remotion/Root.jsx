// Remotion entry for still exports of every template (A light, B bold, C editorial).
import React from 'react';
import { Composition } from 'remotion';
import { Slide } from '../src/slides/Slide';
import { DURATION, FPS } from '../src/slides/motion';
import { SAMPLE_CHROME, SAMPLE_COLLAB, SAMPLE_CUES, SAMPLE_THEME } from './sample';

const STYLES = { A: 'analytics', B: 'innovation', C: 'creativity' };

export function RemotionRoot() {
  const total = SAMPLE_CUES.length;
  return (
    <>
      {Object.entries(STYLES).flatMap(([key, mode]) => SAMPLE_CUES.map((cue, i) => (
        <Composition key={`${key}${i + 1}`} id={`${key}${i + 1}`} component={Slide} durationInFrames={DURATION} fps={FPS} width={1920} height={1080}
          defaultProps={{ cue, mode, theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: i, total, header: { left: 'Plaith × Molsbee Roofing', page: String(i + 1).padStart(2, '0') } }} />
      )))}
      <Composition id="D5" component={Slide} durationInFrames={DURATION} fps={FPS} width={1920} height={1080}
        defaultProps={{ cue: SAMPLE_CUES[0], mode: 'analytics', theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: 0, total, layout: 'call', chrome: SAMPLE_CHROME }} />
      <Composition id="D6" component={Slide} durationInFrames={DURATION} fps={FPS} width={1920} height={1080}
        defaultProps={{ cue: SAMPLE_CUES[5], mode: 'analytics', theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: 5, total, layout: 'call', chrome: SAMPLE_CHROME }} />
      <Composition id="D3" component={Slide} durationInFrames={DURATION} fps={FPS} width={1920} height={1080}
        defaultProps={{ cue: SAMPLE_CUES[0], mode: 'innovation', theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: 0, total, layout: 'call', chrome: SAMPLE_CHROME }} />
    </>
  );
}
