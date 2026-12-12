// Bell's sales demo inside Zoom and Google Meet, loaded as its own chunk at
// /apps. In a normal browser every route falls back to the clickable preview.
//   /apps             preview of both apps
//   /apps/stage       pop-out stage for any call
//   /apps/zoom        Zoom App home URL (side panel or Camera Mode)
//   /apps/meet        Meet add-on side panel
//   /apps/meet/stage  Meet add-on main stage
//   /apps/view/:room  viewer link: the live slides for anyone in the call
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import Panel from './Panel';
import Stage from './Stage';
import Preview, { PopStage } from './Preview';
import { START, readMessage } from './bus';
import { SAMPLE } from './sampleDeck';
import { usePresenter } from './usePresenter';
import { startZoom, zoomCameraListen, zoomCameraSetup, zoomPanelBus } from './zoom';
import { MEET_PROJECT, inMeet, meetPanel, meetStage } from './meet';
import { isRoomId, joinRoom } from './room';
import { onRing, ringRemote } from '../slides/bell/ring';
import './apps.css';

const FIRST = { deck: SAMPLE.publicDeck, state: START };

function Note({ children }) {
  return <div className="ba-note"><img src="/brand/bell-mark.svg" alt="" width="48" height="48" /><p>{children}</p></div>;
}

const errText = (e) => (e?.message ? `Couldn't do that: ${e.message}` : "Couldn't do that. Try again.");

// The panel wired to a platform: `link` is { show, stop, post }.
function LivePanel({ platform, link }) {
  const p = usePresenter();
  const [onStage, setOnStage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const msg = useRef(p.message);
  msg.current = p.message;
  useEffect(() => { link?.post(p.message); }, [link, p.message]);
  const run = async (fn, stageAfter) => {
    setBusy(true); setError('');
    try { await fn(); setOnStage(stageAfter); link?.post(msg.current); } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="ba-solo">
      <Panel platform={platform} p={p} onStage={onStage} busy={busy || !link} error={error} viewer={link?.viewer}
        onShow={() => run(() => link.show(msg.current), true)} onStop={() => run(() => link.stop(), false)} />
    </div>
  );
}

function ZoomEntry() {
  const [z, setZ] = useState(undefined);
  const [shown, setShown] = useState(FIRST);
  useEffect(() => { startZoom().then(setZ); }, []);
  const link = useMemo(() => {
    if (!z || z.context !== 'inMeeting') return null;
    const bus = zoomPanelBus(z.sdk);
    return { show: () => bus.showOnCamera(), stop: () => bus.stopCamera(), post: (m) => bus.post(m), viewer: bus.viewer };
  }, [z]);
  const setup = useRef(false);
  useEffect(() => {
    if (!z || z.context !== 'inCamera' || setup.current) return;
    setup.current = true;
    zoomCameraListen(z.sdk, (m) => { const r = readMessage(m); if (r) setShown(r); });
    zoomCameraSetup(z.sdk, z.target);
  }, [z]);
  if (z === undefined) return <Note>Opening Bell</Note>;
  if (z === null) return <Navigate to="/apps?p=zoom" replace />;
  if (z.context === 'inCamera') return <div className="ba-full"><Stage deck={shown.deck} state={shown.state} camera /></div>;
  if (z.context === 'inMeeting') return <LivePanel platform="zoom" link={link} />;
  return <Note>Open Bell from the Apps button in a Zoom meeting.</Note>;
}

function MeetPanelEntry() {
  const [link, setLink] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!inMeet() || !MEET_PROJECT) return;
    meetPanel().then((m) => setLink({ show: (msg) => m.showToEveryone(msg), stop: () => m.stop(), post: (msg) => m.post(msg) })).catch((e) => setError(errText(e)));
  }, []);
  if (!inMeet()) return <Navigate to="/apps?p=meet" replace />;
  if (!MEET_PROJECT) return <Note>This add-on needs its Google Cloud project number before it can run in Meet.</Note>;
  if (error) return <Note>{error}</Note>;
  return <LivePanel platform="meet" link={link} />;
}

function MeetStageEntry() {
  const [shown, setShown] = useState(FIRST);
  useEffect(() => {
    if (!inMeet() || !MEET_PROJECT) return;
    meetStage((m) => { const r = readMessage(m); if (r) setShown(r); }).catch(() => {});
  }, []);
  if (!inMeet()) return <Navigate to="/apps/stage" replace />;
  return <div className="ba-full"><Stage deck={shown.deck} state={shown.state} /></div>;
}

// A viewer link: the presenter's live slides in any browser, bell and all.
function ViewerEntry() {
  const { room } = useParams();
  const [shown, setShown] = useState(null);
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (!isRoomId(room)) return undefined;
    let live = true;
    let r = null;
    let off = () => {};
    let lastRing = 0;
    const ring = () => { const now = Date.now(); if (now - lastRing > 250) { lastRing = now; ringRemote(); } };
    joinRoom(room, { msg: (m) => { const v = readMessage(m); if (v && live) setShown(v); }, ring })
      .then((joined) => {
        if (!live) { joined.leave(); return; }
        r = joined;
        r.send('ask');
        off = onRing(({ local }) => { if (local) r.send('ring'); });
      })
      .catch(() => { if (live) setLost(true); });
    return () => { live = false; off(); r?.leave(); };
  }, [room]);
  if (!isRoomId(room)) return <Note>This link isn't right. Ask the presenter for a new one.</Note>;
  if (lost) return <Note>Couldn't connect. Check your connection and open the link again.</Note>;
  if (!shown) return <Note>Waiting for the presenter.</Note>;
  return <div className="ba-full"><Stage deck={shown.deck} state={shown.state} /></div>;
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
      <Route path="view/:room" element={<ViewerEntry />} />
      <Route path="*" element={<Navigate to="/apps" replace />} />
    </Routes>
  );
}
