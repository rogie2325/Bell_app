// Bell presentation mode. The host drives a cue deck; every participant renders
// the same three.js visuals locally, synced over the room's data channel.
import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ParticipantEvent, RoomEvent, Track } from 'livekit-client';
import { AudioLines, Check, ChevronLeft, ChevronRight, Link2, MessagesSquare, Presentation, X } from 'lucide-react';
import { DECK } from './deck';
import { StageScene } from './StageScene';
import { useSpeechCues } from './useSpeechCues';
import { supabase } from '../supabase';
import './presentation.css';

const TOPIC = 'present';
const cues = DECK.cues;
const canPresent = (p) => p?.attributes?.role === 'member';

// ---------- camera tile on a raw LiveKit participant ----------

const TILE_EVENTS = [
  ParticipantEvent.TrackSubscribed, ParticipantEvent.TrackUnsubscribed,
  ParticipantEvent.TrackMuted, ParticipantEvent.TrackUnmuted,
  ParticipantEvent.LocalTrackPublished, ParticipantEvent.LocalTrackUnpublished,
  ParticipantEvent.IsSpeakingChanged,
];

function CamTile({ participant, className = '', label }) {
  const videoRef = useRef(null);
  const [, rerender] = useReducer((x) => x + 1, 0);
  useEffect(() => {
    if (!participant) return undefined;
    TILE_EVENTS.forEach((e) => participant.on(e, rerender));
    return () => TILE_EVENTS.forEach((e) => participant.off(e, rerender));
  }, [participant]);

  const pub = participant?.getTrackPublication(Track.Source.Camera);
  const track = pub?.track;
  const on = Boolean(track) && !pub.isMuted;
  useEffect(() => {
    const el = videoRef.current;
    if (!on || !el) return undefined;
    track.attach(el);
    return () => { track.detach(el); };
  }, [track, on]);

  if (!participant) return null;
  const name = participant.name || participant.identity;
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className={`pr-tile ${className} ${participant.isLocal ? 'local' : ''} ${participant.isSpeaking ? 'speaking' : ''}`}>
      {on ? <video ref={videoRef} autoPlay playsInline muted /> : <div className="pr-avatar">{initials}</div>}
      {label && <span className="pr-tile-name">{name}</span>}
    </div>
  );
}

// ---------- overlay copy ----------

function StatNumber({ value, prefix = '', suffix = '' }) {
  const [shown, setShown] = useState(0);
  const decimals = String(value).split('.')[1]?.length || 0;
  useEffect(() => {
    let raf;
    const start = performance.now();
    const tick = (n) => {
      const k = Math.min(1, (n - start) / 1600);
      setShown(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="pr-stat-num">{prefix}{shown.toFixed(decimals)}{suffix}</span>;
}

function CueCopy({ cue }) {
  return (
    <div className="pr-copy" key={cue.id}>
      <span className="pr-tag">{cue.eyebrow}</span>
      <h2>{cue.title}</h2>
      {cue.stat && (
        <div className="pr-stat">
          <StatNumber {...cue.stat} />
          {cue.stat.label && <span className="pr-muted">{cue.stat.label}</span>}
        </div>
      )}
      {cue.body && <p>{cue.body}</p>}
    </div>
  );
}

// ---------- stage (what everyone sees) ----------

function Stage({ cue, mode, room, presenter, participants, levelSource, withPanel }) {
  const canvasRef = useRef(null);
  const labelsRef = useRef(null);
  const sceneRef = useRef(null);

  useEffect(() => {
    const scene = new StageScene(canvasRef.current, labelsRef.current);
    sceneRef.current = scene;
    return () => { scene.dispose(); sceneRef.current = null; };
  }, []);
  useEffect(() => { sceneRef.current?.setCue(cue, mode); }, [cue, mode]);

  // the presenter's voice drives the visuals on every screen
  useEffect(() => {
    const id = setInterval(() => sceneRef.current?.setLevel(levelSource()?.audioLevel ?? 0), 50);
    return () => clearInterval(id);
  }, [levelSource]);

  const others = [room.localParticipant, ...participants].filter((p) => p && p.identity !== presenter?.identity);

  return (
    <div className={`pr-stage ${withPanel ? 'with-panel' : ''}`}>
      <canvas ref={canvasRef} className="pr-canvas" />
      <div ref={labelsRef} className="pr-labels" />
      <CueCopy cue={cue} />
      <CamTile participant={presenter} className="pr-host" label />
      <div className="pr-bubbles">
        {others.map((p) => <CamTile key={p.identity} participant={p} className="pr-bubble" />)}
      </div>
    </div>
  );
}

// ---------- main ----------

export default function PresentationLayer({ room, roomId, participants, isHost, hostOpen, onHostClose }) {
  const [state, setState] = useState({ index: 0, mode: 'talk' });
  const stateRef = useRef(state);
  stateRef.current = state;
  const [presenterId, setPresenterId] = useState(null);
  const [voice, setVoice] = useState(false);
  const [link, setLink] = useState({ status: 'idle', error: '' });
  const hosting = isHost && hostOpen;
  const cue = cues[state.index];

  // ----- send (host) -----
  const broadcast = useCallback((s, to) => {
    if (!room) return;
    const data = new TextEncoder().encode(JSON.stringify({ type: 'PRESENT_CUE', deck: DECK.id, index: s.index, mode: s.mode }));
    room.localParticipant.publishData(data, { reliable: true, topic: TOPIC, ...(to ? { destinationIdentities: to } : {}) })
      .catch((e) => console.warn('Presentation sync failed', e));
  }, [room]);

  useEffect(() => { if (hosting) broadcast(state); }, [hosting, state, broadcast]);

  // closing the panel ends the presentation for everyone
  useEffect(() => {
    if (!isHost || hostOpen) return;
    if (stateRef.current.mode === 'present') broadcast({ ...stateRef.current, mode: 'talk' });
    setState((s) => ({ ...s, mode: 'talk' }));
    setVoice(false);
  }, [isHost, hostOpen, broadcast]);

  // late joiners get the current cue
  useEffect(() => {
    if (!room || !hosting) return undefined;
    const onJoin = (p) => setTimeout(() => broadcast(stateRef.current, [p.identity]), 800);
    room.on(RoomEvent.ParticipantConnected, onJoin);
    return () => { room.off(RoomEvent.ParticipantConnected, onJoin); };
  }, [room, hosting, broadcast]);

  // ----- receive (everyone else) -----
  useEffect(() => {
    if (!room) return undefined;
    const onData = (payload, participant, _kind, topic) => {
      if (topic !== TOPIC || !participant || !canPresent(participant)) return;
      try {
        const msg = JSON.parse(new TextDecoder().decode(payload));
        if (msg.type !== 'PRESENT_CUE' || msg.deck !== DECK.id || !cues[msg.index]) return;
        setPresenterId(participant.identity);
        setState({ index: msg.index, mode: msg.mode === 'present' ? 'present' : 'talk' });
      } catch { /* ignore malformed */ }
    };
    const onLeave = (p) => {
      if (p.identity === presenterId) setState((s) => ({ ...s, mode: 'talk' }));
    };
    room.on(RoomEvent.DataReceived, onData);
    room.on(RoomEvent.ParticipantDisconnected, onLeave);
    return () => {
      room.off(RoomEvent.DataReceived, onData);
      room.off(RoomEvent.ParticipantDisconnected, onLeave);
    };
  }, [room, presenterId]);

  // ----- host controls -----
  const next = useCallback(() => setState((s) => (
    s.mode === 'talk' ? { ...s, mode: 'present' } : { ...s, index: Math.min(cues.length - 1, s.index + 1) }
  )), []);
  const prev = useCallback(() => setState((s) => ({ mode: 'present', index: Math.max(0, s.index - 1) })), []);
  const toggleMode = useCallback(() => setState((s) => ({ ...s, mode: s.mode === 'talk' ? 'present' : 'talk' })), []);

  useEffect(() => {
    if (!hosting) return undefined;
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, [contenteditable="true"]')) return;
      if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && e.target === document.body)) { e.preventDefault(); next(); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === 't' || e.key === 'b') toggleMode();
      else if (e.key === 'v') setVoice((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hosting, next, prev, toggleMode]);

  const listenFor = state.mode === 'talk' ? cue?.keywords : cues[state.index + 1]?.keywords;
  const speech = useSpeechCues({ enabled: hosting && voice, keywords: listenFor, onMatch: next });

  const copyGuestLink = async () => {
    setLink({ status: 'busy', error: '' });
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token}` },
        body: JSON.stringify({ roomName: roomId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not create link');
      const url = `${window.location.origin}/?room=${encodeURIComponent(roomId)}&invite=${encodeURIComponent(body.invite)}`;
      await navigator.clipboard.writeText(url);
      setLink({ status: 'copied', error: '' });
      setTimeout(() => setLink({ status: 'idle', error: '' }), 2000);
    } catch (e) {
      setLink({ status: 'idle', error: e.message });
    }
  };

  // ----- render -----
  const presenter = hosting ? room?.localParticipant
    : [room?.localParticipant, ...participants].find((p) => p?.identity === presenterId);
  const levelSource = useCallback(() => presenter, [presenter]);
  const showStage = room && state.mode === 'present';

  return (
    <>
      {showStage && (
        <Stage cue={cue} mode={state.mode} room={room} presenter={presenter}
          participants={participants} levelSource={levelSource} withPanel={hosting} />
      )}

      {hosting && (
        <aside className="pr-panel">
          <div className="pr-panel-head">
            <span className="pr-tag">Cue {state.index + 1} of {cues.length}</span>
            <button type="button" className="pr-icon-btn" onClick={onHostClose} aria-label="Stop presenting"><X size={18} /></button>
          </div>

          <h3>{state.mode === 'talk' ? 'Ready when you are' : cue.title}</h3>
          <p className="pr-notes">{state.mode === 'talk' ? 'Everyone sees the normal call. Press Present or the right arrow to start.' : cue.notes}</p>

          <div className="pr-controls">
            <button type="button" className="pr-icon-btn" onClick={prev} aria-label="Previous cue"><ChevronLeft size={20} /></button>
            <button type="button" className="pr-pill primary" onClick={toggleMode}>
              {state.mode === 'talk' ? <Presentation size={16} /> : <MessagesSquare size={16} />}
              {state.mode === 'talk' ? 'Present' : 'Back to talk'}
            </button>
            <button type="button" className="pr-icon-btn" onClick={next} aria-label="Next cue"><ChevronRight size={20} /></button>
          </div>

          <div className="pr-box">
            <button type="button" className={`pr-pill small ${voice ? 'on' : ''}`} onClick={() => setVoice(!voice)}>
              <AudioLines size={15} /> Voice cues {voice ? 'on' : 'off'}
            </button>
            {voice && speech.status !== 'listening' && <p className="pr-muted small">{voiceLabel(speech.status)}</p>}
            {voice && listenFor && <p className="pr-muted small">Say {listenFor.map((k) => `"${k}"`).join(', ')} to advance</p>}
            {voice && speech.heard && <p className="pr-heard">{speech.heard}</p>}
          </div>

          <button type="button" className="pr-pill small" onClick={copyGuestLink} disabled={link.status === 'busy'}>
            {link.status === 'copied' ? <Check size={15} /> : <Link2 size={15} />}
            {link.status === 'copied' ? 'Guest link copied' : 'Copy guest link'}
          </button>
          {link.error && <p className="pr-error">{link.error}</p>}

          <ol className="pr-cues">
            {cues.map((c, i) => (
              <li key={c.id}>
                <button type="button" onClick={() => setState({ index: i, mode: 'present' })}
                  className={i === state.index ? (state.mode === 'present' ? 'active' : 'current') : ''}>
                  <span className="pr-cue-n">{String(i + 1).padStart(2, '0')}</span>{c.title}
                </button>
              </li>
            ))}
          </ol>
          <p className="pr-muted small pr-keys">Right arrow next, left back, T talk, V voice</p>
        </aside>
      )}
    </>
  );
}

const voiceLabel = (s) => ({
  off: 'Starting', unsupported: 'Needs Chrome or Edge', blocked: 'Microphone blocked for speech', error: 'Speech error',
}[s] || s);
