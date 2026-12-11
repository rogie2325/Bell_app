// What the prospect sees: the demo slide on stage, or a calm Bell card while
// the presenter is just talking. The same view runs in Zoom Camera Mode, the
// Meet main stage, the pop-out window and the preview.
import React from 'react';
import { SlidePlayer } from '../slides/SlidePlayer';
import { SAMPLE } from './sampleDeck';

export default function Stage({ deck = SAMPLE.publicDeck, state, camera = false }) {
  const cue = deck.cues[state.index];
  const presenting = state.mode === 'present' && cue;
  const c = deck.collab;
  return (
    <div className={`ba-stage${camera ? ' is-camera' : ''}`}>
      {presenting ? (
        <SlidePlayer playKey={`${state.index}-${cue.id}`}
          inputProps={{ cue, mode: deck.mode, theme: deck.theme, collab: deck.collab, index: state.index, total: deck.cues.length }} />
      ) : (
        <div className="ba-idle">
          <img src="/brand/bell-mark.svg" alt="" width="72" height="72" className="ba-ring" />
          <p className="ba-idle-title">
            {c?.sellerName && c?.prospectName ? <>{c.sellerName} <span>for</span> {c.prospectName}</> : deck.title}
          </p>
        </div>
      )}
      {state.free && <span className="ba-made">Made with Bell</span>}
    </div>
  );
}
