// Bell's sales demo inside Zoom and Google Meet, loaded as its own chunk at
// /apps. In a normal browser every route falls back to the clickable preview.
//   /apps             preview of both apps
//   /apps/stage       pop-out stage for any call
//   /apps/zoom        Zoom App home URL (side panel or Camera Mode)
//   /apps/meet        Meet add-on side panel
//   /apps/meet/stage  Meet add-on main stage
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Panel from './Panel';
import Stage from './Stage';
import Preview, { PopStage } from './Preview';
import { START, clean } from './bus';
import { SAMPLE } from './sampleDeck';
import { startZoom, zoomCameraListen, zoomCameraSetup, zoomPanelBus } from './zoom';
import { MEET_PROJECT, inMeet, meetPanel, meetStage } from './meet';
import './apps.css';

const COUNT = SAMPLE.cues.length;

function Note({ children }) {
  return <div className="ba-note"><img src="/brand/bell-mark.svg" alt="" width="48" height="48" /><p>{children}</p></div>;
}

const errText = (e) => (e?.message ? `Couldn't do that: ${e.message}` : "Couldn't do that. Try again.");

// The panel wired to a platform: `link` resolves to { show, stop, post }.
function LivePanel({ platform, link }) {
  const [state, setState] = useState(START);
  const [onStage, setOnStage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { link?.post(clean(state, COUNT)); }, [link, state]);
  const run = async (fn, stageAfter) => {
    setBusy(true); setError('');
    try { await fn(); setOnStage(stageAfter); link?.post(clean(state, COUNT)); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="ba-solo">
      <Panel platform={platform} state={state} setState={setState} onStage={onStage} busy={busy || !link} error={error}
        onShow={() => run(() => link.show(clean(state, COUNT)), true)} onStop={() => run(() => link.stop(), false)} />
    </div>
  );
}

function ZoomEntry() {
  const [z, setZ] = useState(undefined);
  const [state, setState] = useState(START);
  useEffect(() => { startZoom().then(setZ); }, []);
  const link = useMemo(() => {
    if (!z || z.context !== 'inMeeting') return null;
    const bus = zoomPanelBus(z.sdk);
    return { show: () => bus.showOnCamera(), stop: () => bus.stopCamera(), post: (s) => bus.post(s) };
  }, [z]);
  const setup = useRef(false);
  useEffect(() => {
    if (!z || z.context !== 'inCamera' || setup.current) return;
    setup.current = true;
    zoomCameraListen(z.sdk, (s) => setState(clean(s, COUNT)));
    zoomCameraSetup(z.sdk, z.target);
  }, [z]);
  if (z === undefined) return <Note>Opening Bell</Note>;
  if (z === null) return <Navigate to="/apps?p=zoom" replace />;
  if (z.context === 'inCamera') return <div className="ba-full"><Stage state={state} camera /></div>;
  if (z.context === 'inMeeting') return <LivePanel platform="zoom" link={link} />;
  return <Note>Open Bell from the Apps button in a Zoom meeting.</Note>;
}

function MeetPanelEntry() {
  const [link, setLink] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!inMeet() || !MEET_PROJECT) return;
    meetPanel().then((m) => setLink({ show: (s) => m.showToEveryone(s), stop: () => m.stop(), post: (s) => m.post(s) })).catch((e) => setError(errText(e)));
  }, []);
  if (!inMeet()) return <Navigate to="/apps?p=meet" replace />;
  if (!MEET_PROJECT) return <Note>This add-on needs its Google Cloud project number before it can run in Meet.</Note>;
  if (error) return <Note>{error}</Note>;
  return <LivePanel platform="meet" link={link} />;
}

function MeetStageEntry() {
  const [state, setState] = useState(START);
  useEffect(() => {
    if (!inMeet() || !MEET_PROJECT) return;
    meetStage((s) => setState(clean(s, COUNT))).catch(() => {});
  }, []);
  if (!inMeet()) return <Navigate to="/apps/stage" replace />;
  return <div className="ba-full"><Stage state={state} /></div>;
}

export default function MeetingApps() {
  useEffect(() => { document.title = 'Bell for Zoom and Meet'; }, []);
  return (
    <Routes>
      <Route index element={<Preview />} />
      <Route path="stage" element={<PopStage />} />
      <Route path="zoom" element={<ZoomEntry />} />
      <Route path="meet" element={<MeetPanelEntry />} />
      <Route path="meet/stage" element={<MeetStageEntry />} />
      <Route path="*" element={<Navigate to="/apps" replace />} />
    </Routes>
  );
}
