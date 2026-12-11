// Records a call in the presenter's browser and saves it to their account.
//
// The browser captures only one element: the slides and people (.dr-recorded).
// Notes, the cue panel, the assistant and every button are outside it, so they can
// never be in a recording. Each half minute is uploaded as it is made, so a crash
// loses seconds. It lives outside React: leaving the call still saves the last part.
import { RoomEvent, Track } from 'livekit-client';
import { useSyncExternalStore } from 'react';
import { supabase } from '../supabase';
import { postJson } from './api';

const W = 1280;
const H = 720;
const PART_MS = 30000;
const FRAME_MS = 1000 / 26;
const TYPES = ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4;codecs="avc1.640028,opus"', 'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"'];

// Chrome and Edge on a computer.
export const canRecord = () => typeof window !== 'undefined' && 'RestrictionTarget' in window && 'MediaStreamTrackProcessor' in window && 'MediaStreamTrackGenerator' in window
  && Boolean(navigator.mediaDevices?.getDisplayMedia) && TYPES.some((t) => window.MediaRecorder?.isTypeSupported(t));

// ---------- what the buttons and notices show ----------
const OFF = { status: 'off', startedAt: 0, note: '' }; // off | starting | on | saving | saved | error
let state = OFF;
const watchers = new Set();
const set = (next) => { state = { ...state, ...next }; watchers.forEach((f) => f()); };
export const useRecorder = () => useSyncExternalStore((f) => { watchers.add(f); return () => watchers.delete(f); }, () => state);
export const dismissRecorder = () => { if (['saved', 'error'].includes(state.status)) { state = OFF; watchers.forEach((f) => f()); } };

let run = null;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const warn = (e) => { e.preventDefault(); e.returnValue = ''; };

// Everyone's microphone, the presenter's included, in one track. People come and go
// and microphones restart, so it is matched to the room again on each change.
function mixAudio(room) {
  const ctx = new AudioContext();
  const out = ctx.createMediaStreamDestination();
  // a silent source keeps the sound running when nobody has a microphone on
  const still = ctx.createConstantSource();
  const mute = ctx.createGain();
  mute.gain.value = 0;
  still.connect(mute).connect(out);
  still.start();
  const nodes = new Map();
  const sync = () => {
    const now = new Map();
    for (const p of [room.localParticipant, ...room.remoteParticipants.values()]) {
      for (const pub of p.trackPublications.values()) {
        const t = pub.track?.mediaStreamTrack;
        if (pub.kind === Track.Kind.Audio && t && t.readyState === 'live') now.set(t.id, t);
      }
    }
    for (const [id, node] of nodes) if (!now.has(id)) { node.disconnect(); nodes.delete(id); }
    for (const [id, t] of now) if (!nodes.has(id)) { const node = ctx.createMediaStreamSource(new MediaStream([t])); node.connect(out); nodes.set(id, node); }
  };
  const soon = () => { sync(); setTimeout(sync, 600); };
  const events = [RoomEvent.TrackSubscribed, RoomEvent.TrackUnsubscribed, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.ParticipantDisconnected];
  events.forEach((e) => room.on(e, soon));
  sync();
  ctx.resume().catch(() => {});
  return { track: out.stream.getAudioTracks()[0], close: () => { events.forEach((e) => room.off(e, soon)); ctx.close().catch(() => {}); } };
}

// Draws what is captured onto a steady 1280 x 720 picture, whatever the window does.
function steadyVideo(track) {
  const reader = new window.MediaStreamTrackProcessor({ track }).readable.getReader();
  const out = new window.MediaStreamTrackGenerator({ kind: 'video' });
  const writer = out.writable.getWriter();
  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext('2d', { alpha: false });
  let last = 0;
  let closed = false;
  const emit = () => {
    last = performance.now();
    const frame = new window.VideoFrame(canvas, { timestamp: Math.round(last * 1000) });
    return writer.write(frame).catch(() => frame.close());
  };
  (async () => {
    while (!closed) {
      const { value, done } = await reader.read().catch(() => ({ done: true }));
      if (done) break;
      if (performance.now() - last < FRAME_MS) { value.close(); continue; }
      const sw = Math.max(1, value.displayWidth);
      const sh = value.displayHeight;
      const k = Math.min(W / sw, H / sh);
      ctx.fillStyle = '#0b0c14';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(value, 0, 0, sw, sh, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k);
      value.close();
      await emit();
    }
  })();
  // a still picture sends no new frames; repeat the last one so the time keeps moving
  const idle = setInterval(() => { if (!closed && performance.now() - last > 450) emit(); }, 500);
  return { track: out, close: () => { closed = true; clearInterval(idle); reader.cancel().catch(() => {}); writer.close().catch(() => {}); } };
}

export async function startRecording({ room, element, deckId, title }) {
  if (run || !canRecord()) return;
  set({ status: 'starting', note: '', startedAt: 0 });
  const undo = [];
  const back = () => { undo.splice(0).reverse().forEach((f) => { try { f(); } catch { /* already gone */ } }); };
  try {
    const shown = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 24, max: 30 } }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', monitorTypeSurfaces: 'exclude',
    });
    const [screen] = shown.getVideoTracks();
    undo.push(() => screen.stop());
    element.classList.add('is-recorded'); // its own layer, which capturing one element needs
    undo.push(() => element.classList.remove('is-recorded'));
    try {
      await screen.restrictTo(await window.RestrictionTarget.fromElement(element));
    } catch { throw new Error('Choose this Bell Live tab when your browser asks what to share.'); }

    const mime = TYPES.find((t) => window.MediaRecorder.isTypeSupported(t));
    const { id, path, maxParts, maxBytes } = await postJson('/api/recordings', { action: 'start', deckId, title, mime });
    const audio = mixAudio(room);
    undo.push(audio.close);
    const video = steadyVideo(screen);
    undo.push(video.close);
    const recorder = new window.MediaRecorder(new MediaStream([video.track, audio.track]), { mimeType: mime, videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 96_000 });

    const job = { id, parts: 0, bytes: 0, failed: false, queue: Promise.resolve(), recorder, startedAt: Date.now(), stopping: null };
    run = job;
    const send = async (blob, n) => {
      const name = `${path}/${String(n).padStart(5, '0')}`;
      for (let tries = 0; tries < 12; tries += 1) {
        const { error } = await supabase.storage.from('recordings').upload(name, blob, { contentType: mime.split(';')[0], upsert: false }).catch((e) => ({ error: e }));
        if (!error || /exists|duplicate/i.test(error.message || '')) return;
        await wait(Math.min(15000, 800 * 2 ** tries));
      }
      // the parts after a missing one could not be played, so it ends here
      job.failed = true;
      stopRecording('Your connection dropped, so the recording stops there.');
    };
    recorder.ondataavailable = ({ data }) => {
      if (!data.size || job.failed) return;
      const n = job.parts;
      job.parts += 1;
      job.bytes += data.size;
      job.queue = job.queue.then(() => (job.failed ? undefined : send(data, n)));
      if (job.parts >= maxParts - 1 || job.bytes > maxBytes - 9_000_000) stopRecording('You have reached your recording space.');
    };
    recorder.onerror = () => stopRecording('The recording stopped early.');
    screen.addEventListener('ended', () => stopRecording());
    job.close = back;
    window.addEventListener('beforeunload', warn);
    recorder.start(PART_MS);
    set({ status: 'on', startedAt: job.startedAt });
  } catch (e) {
    back();
    run = null;
    // closing the browser's question is a change of mind, not a problem
    if (e?.name === 'NotAllowedError') set(OFF); else set({ status: 'error', note: e?.message || 'The recording could not start.' });
  }
}

export function stopRecording(note = '') {
  const job = run;
  if (!job) return Promise.resolve();
  job.stopping ??= (async () => {
    set({ status: 'saving', note });
    const seconds = (Date.now() - job.startedAt) / 1000;
    if (job.recorder.state !== 'inactive') await new Promise((done) => { job.recorder.onstop = done; job.recorder.stop(); });
    job.close();
    await job.queue;
    let empty = false;
    for (let tries = 0; tries < 4; tries += 1) {
      try { ({ empty = false } = await postJson('/api/recordings', { action: 'finish', id: job.id, seconds })); break; } catch { await wait(1500 * (tries + 1)); }
    }
    window.removeEventListener('beforeunload', warn);
    run = null;
    set(empty ? { status: 'error', note: 'The recording could not be saved.' } : { status: 'saved', note });
  })();
  return job.stopping;
}
