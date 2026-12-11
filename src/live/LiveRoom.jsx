// A Bell Live: the host on full screen, up to three guests on stage, and
// everyone else watching. Viewers send the same reactions as a Bell call,
// chat, ring the bell and raise a hand; the host brings people up, sends them
// back, removes them, or ends the live. Messages travel on the room's data
// channel (topic "live"); stage changes go through /api/live, because only
// the server can let a viewer publish video.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  LiveKitRoom, RoomAudioRenderer, VideoTrack, useDataChannel, useLocalParticipant, useParticipants, useRoomContext, useTracks,
} from '@livekit/components-react';
import { RoomEvent, Track } from 'livekit-client';
import { ArrowLeft, Bell, Hand, LogOut, Radio, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { postJson } from '../demo/api';
import { loadChime, playChime } from '../slides/bell/ring';
import { REACTION, REACTIONS } from './reactions';
import { VisibilityPill } from './Studio';
import { useLiveChrome } from './chrome';
import GoLiveIntro from './GoLiveIntro';
import './live.css';

const TOPIC = 'live';
const enc = (o) => new TextEncoder().encode(JSON.stringify(o));
const dec = (p) => { try { return JSON.parse(new TextDecoder().decode(p)); } catch { return null; } };
const roleOf = (p) => p?.attributes?.role || 'viewer';
const initial = (n = '') => (n.trim()[0] || '?').toUpperCase();
const photoOf = (p) => { try { return JSON.parse(p?.metadata || '{}').photoURL || ''; } catch { return ''; } };
const MAX_CHAT = 200;

function Avatar({ p }) {
  const src = photoOf(p);
  return <span className="lx-ava">{src ? <img src={src} alt="" /> : initial(p?.name)}</span>;
}

export default function LiveRoom() {
  useLiveChrome();
  const { room: roomName } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Bell Live';
    let on = true;
    const invite = new URLSearchParams(window.location.search).get('invite') || undefined;
    postJson('/api/live', { action: 'token', roomName, invite })
      .then((s) => { if (on) setSession(s); })
      .catch((e) => { if (on) setError(e.message); });
    return () => { on = false; };
  }, [roomName]);

  if (error || !session) {
    return (
      <main className="lx" style={{ display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
        <div className="lx-horizon" aria-hidden="true" />
        <div style={{ position: 'relative', display: 'grid', gap: 16, justifyItems: 'center' }}>
          {error ? <p role="alert" style={{ margin: 0, fontSize: 18 }}>{error}</p> : <p style={{ margin: 0, color: '#9095b5' }}>Joining the live</p>}
          {error && <Link className="lx-btn" to="/demo/live"><ArrowLeft size={18} aria-hidden="true" />Back to Live</Link>}
        </div>
      </main>
    );
  }

  const isHost = session.role === 'host';
  return (
    <LiveKitRoom
      className="lx lx-room"
      serverUrl={import.meta.env.VITE_LIVEKIT_URL}
      token={session.token}
      connect
      video={isHost}
      audio={isHost}
      onDisconnected={() => navigate('/demo/live')}
      onError={(e) => setError(e?.message || 'The live stopped. Try again.')}
    >
      <Stage roomName={roomName} isHost={isHost} startVisibility={session.visibility || 'friends'} />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

function Stage({ roomName, isHost, startVisibility }) {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const participants = useParticipants();
  const cams = useTracks([{ source: Track.Source.Camera, withPlaceholder: false }]);
  const [, bump] = useState(0);
  const [floats, setFloats] = useState([]);
  const [chat, setChat] = useState([]);
  const [hands, setHands] = useState({}); // host only: identity -> name
  const [handUp, setHandUp] = useState(false);
  const [toast, setToast] = useState('');
  const [ending, setEnding] = useState(false);
  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState(startVisibility);
  const [intro, setIntro] = useState(isHost); // the "You're now live" moment
  const endIntro = useCallback(() => setIntro(false), []);
  const last = useRef({ react: 0, chat: 0, ring: 0, from: new Map() });
  const seq = useRef(0);

  const host = participants.find((p) => roleOf(p) === 'host');
  const guests = participants.filter((p) => roleOf(p) === 'guest');
  const myRole = isHost ? 'host' : roleOf(localParticipant);
  const camOf = (p) => cams.find((t) => t.participant.identity === p?.identity);
  const hostCam = camOf(host);
  const viewers = Math.max(0, participants.length - 1);

  useEffect(() => { loadChime(); }, []);

  // attributes and permissions change on the server (stage moves), so redraw on them
  useEffect(() => {
    const redraw = () => bump((n) => n + 1);
    room.on(RoomEvent.ParticipantAttributesChanged, redraw);
    room.on(RoomEvent.ParticipantPermissionsChanged, redraw);
    return () => {
      room.off(RoomEvent.ParticipantAttributesChanged, redraw);
      room.off(RoomEvent.ParticipantPermissionsChanged, redraw);
    };
  }, [room]);

  const say = useCallback((msg) => { setToast(msg); }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // brought on stage: turn on camera and mic; sent back: they are off already
  const wasGuest = useRef(false);
  useEffect(() => {
    if (isHost) return;
    const guest = myRole === 'guest';
    if (guest && !wasGuest.current) {
      setHandUp(false);
      say("You're on stage");
      localParticipant.setCameraEnabled(true).catch(() => say("Bell couldn't turn on your camera"));
      localParticipant.setMicrophoneEnabled(true).catch(() => {});
    } else if (!guest && wasGuest.current) {
      localParticipant.setCameraEnabled(false).catch(() => {});
      localParticipant.setMicrophoneEnabled(false).catch(() => {});
      say('You left the stage');
    }
    wasGuest.current = guest;
  }, [myRole, isHost, localParticipant, say]);

  const addFloat = useCallback((id) => {
    const key = ++seq.current;
    setFloats((f) => [...f.slice(-14), { id, key, x: 66 + Math.random() * 22 }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.key !== key)), 2500);
  }, []);
  const addChat = useCallback((line) => setChat((c) => [...c.slice(-29), { ...line, key: ++seq.current }]), []);

  const onMessage = useCallback((msg) => {
    const d = dec(msg.payload);
    const from = msg.from;
    if (!d || !from) return;
    const now = Date.now();
    const lastFrom = last.current.from.get(from.identity) || 0;
    if (d.t === 'R' && REACTION[d.i]) {
      if (now - lastFrom < 300) return; // at most about three a second from each person
      last.current.from.set(from.identity, now);
      addFloat(d.i);
    } else if (d.t === 'C' && typeof d.text === 'string') {
      const body = d.text.trim().slice(0, MAX_CHAT);
      if (body) addChat({ name: from.name || 'Someone', text: body });
    } else if (d.t === 'B') {
      if (now - lastFrom < 1000) return;
      last.current.from.set(from.identity, now);
      playChime();
      addFloat('party');
    } else if (d.t === 'V' && roleOf(from) === 'host' && (d.v === 'public' || d.v === 'friends')) {
      setVisibility(d.v);
    } else if (d.t === 'H' && isHost) {
      setHands((h) => {
        const next = { ...h };
        if (d.up) next[from.identity] = from.name || 'Someone'; else delete next[from.identity];
        return next;
      });
      if (d.up) say(`${from.name || 'Someone'} raised a hand`);
    }
  }, [addFloat, addChat, isHost, say]);
  const { send } = useDataChannel(TOPIC, onMessage);
  const publish = useCallback((obj, opts = {}) => send(enc(obj), { reliable: true, topic: TOPIC, ...opts }).catch(() => {}), [send]);

  // someone who leaves takes their raised hand with them
  useEffect(() => {
    if (!isHost) return;
    const here = new Set(participants.map((p) => p.identity));
    setHands((h) => (Object.keys(h).some((id) => !here.has(id)) ? Object.fromEntries(Object.entries(h).filter(([id]) => here.has(id))) : h));
  }, [participants, isHost]);

  const react = (id) => {
    const now = Date.now();
    if (now - last.current.react < 400) return;
    last.current.react = now;
    publish({ t: 'R', i: id }, { reliable: false });
    addFloat(id);
  };
  const ring = () => {
    const now = Date.now();
    if (now - last.current.ring < 1000) return;
    last.current.ring = now;
    playChime();
    addFloat('party');
    publish({ t: 'B' });
  };
  const sendChat = (e) => {
    e.preventDefault();
    const body = text.trim().slice(0, MAX_CHAT);
    const now = Date.now();
    if (!body || now - last.current.chat < 1000) return;
    last.current.chat = now;
    publish({ t: 'C', text: body });
    addChat({ name: 'You', text: body });
    setText('');
  };
  const toggleHand = () => {
    if (!host) return;
    const up = !handUp;
    setHandUp(up);
    publish({ t: 'H', up }, { destinationIdentities: [host.identity] });
  };

  const act = async (body, done) => {
    try { await postJson('/api/live', { roomName, ...body }); if (done) say(done); } catch (e) { say(e.message); }
  };
  const bringUp = (identity) => { setHands((h) => { const n = { ...h }; delete n[identity]; return n; }); act({ action: 'stage', identity, onStage: true }); };
  const sendBack = (identity) => act({ action: 'stage', identity, onStage: false });
  const removeFromLive = (identity) => act({ action: 'remove', identity }, 'Removed from the live');
  const switchVisibility = async (next) => {
    try {
      const { visibility: now } = await postJson('/api/live', { action: 'visibility', roomName, visibility: next });
      setVisibility(now);
      publish({ t: 'V', v: now });
      say(now === 'public' ? 'Your live is public. Anyone on Bell can watch.' : 'Friends only now. New people need your link.');
    } catch (e) { say(e.message); }
  };
  const inviteFriends = async () => {
    try {
      const { invite } = await postJson('/api/live', { action: 'invite', roomName });
      const url = `${window.location.origin}/demo/live/${encodeURIComponent(roomName)}?invite=${encodeURIComponent(invite)}`;
      if (navigator.share) { await navigator.share({ title: 'Join my Bell live', url }).catch(() => {}); return; }
      await navigator.clipboard.writeText(url);
      say('Friends link copied. It works for a day.');
    } catch (e) { say(e.message || "Bell couldn't make the link. Try again."); }
  };
  const endLive = async () => {
    try { await postJson('/api/live', { action: 'end', roomName }); } catch { /* leaving anyway */ }
    room.disconnect();
  };

  const handList = Object.entries(hands);
  return (
    <>
      <div className="lx-main">
        {hostCam ? <VideoTrack trackRef={hostCam} /> : (
          <div className="lx-wait"><div><Radio size={28} aria-hidden="true" /><p>{isHost ? 'Turn on your camera to start' : 'The host will be right back'}</p></div></div>
        )}
      </div>

      <div className="lx-bar">
        <button type="button" className="lx-btn icon" aria-label={isHost ? 'Leave the live' : 'Back to Live'} onClick={() => (isHost ? setEnding(true) : room.disconnect())}><ArrowLeft size={20} aria-hidden="true" /></button>
        {host && <div className="lx-host"><Avatar p={host} /><span>{isHost ? 'You' : host.name}</span></div>}
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
          <VisibilityPill visibility={visibility} isHost={isHost} onSwitch={switchVisibility} />
          <span className="lx-badge"><span className="lx-dot" aria-hidden="true" />LIVE</span>
          <span className="lx-chip"><Users size={12} aria-hidden="true" />{viewers}</span>
        </span>
        {isHost && <button type="button" className="lx-btn danger" onClick={() => setEnding(true)}>End</button>}
      </div>
      {isHost && <button type="button" className="lx-btn" style={{ position: 'absolute', left: 14, top: 66, zIndex: 3 }} onClick={inviteFriends}><UserPlus size={16} aria-hidden="true" />Invite friends</button>}

      <div className="lx-stage">
        {guests.map((g) => {
          const cam = camOf(g);
          return (
            <div key={g.identity} className="lx-tile">
              {cam && <VideoTrack trackRef={cam} />}
              <em>{g.identity === localParticipant.identity ? 'You' : g.name}</em>
              {isHost && <button type="button" aria-label={`Send ${g.name} back to watching`} onClick={() => sendBack(g.identity)}><X size={14} aria-hidden="true" /></button>}
            </div>
          );
        })}
        {myRole === 'guest' && <button type="button" className="lx-btn" onClick={() => act({ action: 'stepDown' })}>Leave stage</button>}
      </div>

      {isHost && handList.length > 0 && (
        <section className="lx-hands" aria-label="Raised hands">
          <h2>Raised hands</h2>
          {handList.map(([id, name]) => (
            <div key={id} className="lx-hand">
              <span>{name}</span>
              <button type="button" className="lx-btn primary" onClick={() => bringUp(id)}>Bring up</button>
              <button type="button" className="lx-btn icon" style={{ width: 34, height: 34 }} aria-label={`Remove ${name} from the live`} onClick={() => removeFromLive(id)}><UserMinus size={16} aria-hidden="true" /></button>
            </div>
          ))}
        </section>
      )}

      <div className="lx-chat" aria-live="polite">
        {chat.map((c) => <p key={c.key}><b>{c.name}</b> {c.text}</p>)}
      </div>

      {floats.map((f) => {
        const R = REACTION[f.id];
        return <span key={f.key} className="lx-float" style={{ left: `${f.x}%`, background: R.color, boxShadow: `0 10px 26px ${R.color}73` }} aria-hidden="true"><R.Icon size={20} /></span>;
      })}

      <div className="lx-react" role="group" aria-label="Reactions">
        {REACTIONS.map(({ id, Icon, label, color }) => (
          <button key={id} type="button" aria-label={label} title={label} onClick={() => react(id)}><Icon size={22} color={color} aria-hidden="true" /></button>
        ))}
        <button type="button" className="bell" aria-label="Ring the bell for everyone" title="Ring the bell" onClick={ring}><Bell size={22} color="#fff" aria-hidden="true" /></button>
      </div>

      <div className="lx-foot">
        <form onSubmit={sendChat}>
          <label htmlFor="lx-say" className="lx-sr">Say something</label>
          <input id="lx-say" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_CHAT} placeholder="Say something" autoComplete="off" />
        </form>
        {!isHost && myRole !== 'guest' && (
          <button type="button" className={`lx-btn ${handUp ? 'primary' : ''}`} aria-pressed={handUp} onClick={toggleHand}><Hand size={18} aria-hidden="true" />{handUp ? 'Hand up' : 'Join stage'}</button>
        )}
        {!isHost && <button type="button" className="lx-btn icon" aria-label="Leave the live" onClick={() => room.disconnect()}><LogOut size={18} aria-hidden="true" /></button>}
      </div>

      {toast && <div className="lx-toast" role="status">{toast}</div>}
      {intro && <GoLiveIntro visibility={startVisibility} onDone={endIntro} />}

      {ending && (
        <div className="lx-wait" style={{ zIndex: 10, background: 'rgba(11, 12, 20, 0.88)' }} role="dialog" aria-modal="true" aria-labelledby="lx-end-q">
          <div style={{ display: 'grid', gap: 14, justifyItems: 'center', color: '#f1f2f8' }}>
            <p id="lx-end-q" style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>End this live for everyone?</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="lx-btn" onClick={() => setEnding(false)}>Keep going</button>
              <button type="button" className="lx-btn danger" onClick={endLive}>End live</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
