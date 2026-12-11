// What the prospect sees: the demo slide on stage, or a calm Bell card while
// the presenter is just talking. The same view runs in Zoom Camera Mode, the
// Meet main stage, the pop-out window and the preview.
import React from 'react';
import { SlidePlayer } from '../slides/SlidePlayer';
import { SAMPLE, stageProps } from './sampleDeck';

export default function Stage({ state, camera = false }) {
  const presenting = state.mode === 'present';
  return (
    <div className={`ba-stage${camera ? ' is-camera' : ''}`}>
      {presenting ? (
        <SlidePlayer playKey={`cue-${state.index}`} inputProps={stageProps(state.index)} />
      ) : (
        <div className="ba-idle">
          <img src="/brand/bell-mark.svg" alt="" width="72" height="72" className="ba-ring" />
          <p className="ba-idle-title">{SAMPLE.collab.sellerName} <span>for</span> {SAMPLE.collab.prospectName}</p>
        </div>
      )}
      {state.free && <span className="ba-made">Made with Bell</span>}
    </div>
  );
}
