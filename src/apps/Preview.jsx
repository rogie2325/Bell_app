// Clickable preview of both meeting apps in a normal browser: a mock Zoom or
// Meet window with the real panel and the real stage, wired through the same
// state the platforms carry. Pop out opens the stage in its own window.
import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Mic, PhoneOff, Video } from 'lucide-react';
import Panel from './Panel';
import Stage from './Stage';
import { START, localBus } from './bus';
import { SAMPLE } from './sampleDeck';

const pick = (v, ok, d) => (ok.includes(v) ? v : d);

export default function Preview() {
  const params = new URLSearchParams(window.location.search);
  const [platform, setPlatform] = useState(pick(params.get('p'), ['zoom', 'meet'], 'zoom'));
  const [state, setState] = useState(START);
  const [onStage, setOnStage] = useState(false);
  const bus = useMemo(() => localBus(), []);
  useEffect(() => () => bus.close(), [bus]);
  useEffect(() => { bus.post(state); }, [bus, state]);
  // a pop-out that opens late asks for the current state
  useEffect(() => bus.subscribe((m) => { if (m === 'ask') bus.post(state); }), [bus, state]);

  const switchTo = (p) => { setPlatform(p); setOnStage(false); };
  const prospect = SAMPLE.guestName;

  return (
    <div className={`ba-preview is-${platform}`}>
      <div className="ba-bar">
        <img src="/brand/bell-mark.svg" alt="Bell" width="28" height="28" />
        <div className="ba-seg" role="group" aria-label="Platform">
          <button type="button" className={platform === 'zoom' ? 'on' : ''} onClick={() => switchTo('zoom')}>Zoom</button>
          <button type="button" className={platform === 'meet' ? 'on' : ''} onClick={() => switchTo('meet')}>Google Meet</button>
        </div>
        <div className="ba-seg" role="group" aria-label="Plan">
          <button type="button" className={state.free ? 'on' : ''} onClick={() => setState((s) => ({ ...s, free: true }))}>Free</button>
          <button type="button" className={!state.free ? 'on' : ''} onClick={() => setState((s) => ({ ...s, free: false }))}>Paid</button>
        </div>
        <a className="ba-pop" href="/apps/stage" target="_blank" rel="noopener"><ExternalLink size={15} /> Pop out stage</a>
      </div>

      <div className="ba-window">
        <div className="ba-meeting">
          {platform === 'zoom' ? (
            <div className="ba-gallery">
              <div className={`ba-tile big${onStage ? ' camera' : ''}`}>
                {onStage ? <Stage state={state} camera /> : <span className="ba-face">{SAMPLE.collab.presenterName[0]}</span>}
                <span className="ba-name">{SAMPLE.collab.presenterName}</span>
              </div>
              <div className="ba-tile"><span className="ba-face guest">{prospect[0]}</span><span className="ba-name">{prospect}</span></div>
            </div>
          ) : (
            <div className={`ba-meetstage${onStage ? ' on' : ''}`}>
              {onStage && <div className="ba-main"><Stage state={state} /></div>}
              <div className="ba-side-tiles">
                <div className="ba-tile"><span className="ba-face">{SAMPLE.collab.presenterName[0]}</span><span className="ba-name">{SAMPLE.collab.presenterName}</span></div>
                <div className="ba-tile"><span className="ba-face guest">{prospect[0]}</span><span className="ba-name">{prospect}</span></div>
              </div>
            </div>
          )}
          <div className="ba-callbar" aria-hidden="true">
            <span><Mic size={16} /></span><span><Video size={16} /></span><span className="end"><PhoneOff size={16} /></span>
          </div>
        </div>
        <Panel platform={platform} state={state} setState={setState} onStage={onStage}
          onShow={() => setOnStage(true)} onStop={() => setOnStage(false)} />
      </div>
    </div>
  );
}

// The pop-out stage: a plain window the presenter can share in any call.
export function PopStage() {
  const [state, setState] = useState(START);
  useEffect(() => {
    const bus = localBus();
    const off = bus.subscribe((m) => { if (m && m !== 'ask') setState(m); });
    bus.post('ask');
    return () => { off(); bus.close(); };
  }, []);
  return <div className="ba-full"><Stage state={state} /></div>;
}
