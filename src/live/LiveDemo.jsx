// Bell Live demo: the whole Live flow on one phone with no account and no
// server. Your camera is the host; the viewers, chat, raised hands, stage
// guests, reactions and bell rings are pretend, made up on this device.
// Nothing is sent anywhere. Built only into dev and preview builds (App.jsx).
// It imports nothing that needs Supabase or LiveKit, so it loads even when a
// preview has no sign-in settings.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, Globe, Hand, LogOut, Radio, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { loadChime, playChime } from '../slides/bell/ring';
import LiveBell from './LiveBell';
import FeatureBadges from './FeatureBadges';
import Studio, { VisibilityPill } from './Studio';
import LiveFeed from './LiveFeed';
import GoLiveIntro from './GoLiveIntro';
import RingGate from './RingGate';
import { useLiveChrome } from './chrome';
import { REACTION, REACTIONS } from './reactions';
import './live.css';

const ME = 'Elijah (demo)';
const PEOPLE = ['Maya', 'Jordan', 'Dee', 'Kai', 'Nia', 'Lee', 'Sam', 'Ava'];
const FRIENDS = ['Tasha', 'Marcus', 'Jay', 'Bri', 'Dre'];
const LINES = ['hi from Philly', 'first time here', 'this is fire', 'ring the bell!', 'how long you been live?', 'lol', 'can I come up?', 'love this', 'Saturn for sure', 'whats the game tonight?'];
// pretend public lives across a few countries, for the country rows and filters
const FEED = [
  ['Trivia night', 'Maya', 1240, 'US', 'Trivia'], ['Late night talk', 'Dee', 2910, 'US', 'Talk'], ['Guess the song', 'Kai', 611, 'US', 'Music'],
  ['Draw with me', 'Jordan', 384, 'US', 'Art'], ['Fantasy football picks', 'Marcus', 455, 'US', 'Sports'],
  ['Afrobeats only', 'Tobi', 1880, 'NG', 'Music'], ['Lagos after dark', 'Ada', 940, 'NG', 'Talk'], ['Naija trivia', 'Chidi', 312, 'NG', 'Trivia'],
  ['Grime and chill', 'Leon', 702, 'GB', 'Music'], ['Premier League talk', 'Harry', 1530, 'GB', 'Sports'], ['Stand up practice', 'Priya', 268, 'GB', 'Comedy'],
  ['Learn Portuguese', 'Lu', 520, 'BR', 'Learning'], ['Samba and games', 'Rafa', 1210, 'BR', 'Gaming'],
  ['Mobile game night', 'Jin', 2200, 'KR', 'Gaming'], ['Sketch club', 'Mina', 430, 'KR', 'Art'],
  ['Dancehall vibes', 'Shan', 860, 'JM', 'Music'], ['Toronto study hall', 'Ravi', 190, 'CA', 'Learning'],
].map(([title, host, viewers, country, interest], i) => ({ id: `f${i}`, title, host, viewers, country, interest }));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// never on the real site, whatever the build
const onRealSite = () => typeof window !== 'undefined' && /(^|\.)bell-live\.app$/.test(window.location.hostname);

export default function LiveDemo() {
  const [view, setView] = useState({ screen: 'gate' }); // gate | home | host | watch
  const enter = useCallback(() => setView({ screen: 'home' }), []);
  const [studio, setStudio] = useState(false);
  useLiveChrome();
  useEffect(() => { document.title = 'Bell Live demo'; loadChime(); }, []);
  if (onRealSite()) return <main className="lx" style={{ display: 'grid', placeItems: 'center' }}><p>Not available here.</p></main>;
  if (view.screen === 'gate') return <RingGate onEnter={enter} />;

  if (view.screen === 'home') {
    return (
      <main className="lx">
        <div className="lx-horizon" aria-hidden="true" />
        <div className="lx-home">
          <FeatureBadges />
          <DemoBanner />
          <header className="lx-top">
            <div className="lx-brandbox">
              <div className="lx-brand"><LiveBell size={52} /> Bell <span className="lx-livetag"><span className="lx-dot" aria-hidden="true" />Live</span></div>
              <p className="lx-tagline">Your Virtual Lifestyle At Ease</p>
            </div>
            <nav className="lx-switch" aria-label="Community or Live">
              <a href="/" title="Community needs a real account">Community</a>
              <span aria-current="page"><span className="lx-dot" aria-hidden="true" />Live</span>
            </nav>
          </header>
          <div className="lx-go-row">
            <p>Start with friends. Go public when you're ready.</p>
            <button type="button" className="lx-btn primary lx-big" onClick={() => setStudio(true)}><Radio size={20} aria-hidden="true" />Go live</button>
          </div>
          <h2 className="lx-h"><Globe size={16} color="#22d3ee" aria-hidden="true" />Public lives</h2>
          <LiveFeed lives={FEED.map((l) => ({ ...l, onOpen: () => setView({ screen: 'watch', title: l.title, host: l.host }) }))} />
          <p className="lx-credit">Created By Elijah Rose</p>
        </div>
        {studio && <DemoStudio onClose={() => setStudio(false)} onStart={({ title, visibility, invited }) => { setStudio(false); setView({ screen: 'host', title, visibility, invited }); }} />}
      </main>
    );
  }
  return <DemoRoom key={view.screen + view.title} isHost={view.screen === 'host'} title={view.title} hostName={view.host} startVisibility={view.visibility || 'public'} invited={view.invited || []} onLeave={() => setView({ screen: 'home' })} />;
}

// the studio with a camera check and pretend friends to invite
function DemoStudio({ onClose, onStart }) {
  const cam = useCamera(true);
  const [invited, setInvited] = useState(FRIENDS.slice(0, 2));
  const toggle = (f) => setInvited((l) => (l.includes(f) ? l.filter((x) => x !== f) : [...l, f]));
  return (
    <Studio onClose={onClose} onStart={({ title, visibility }) => onStart({ title, visibility, invited })}>
      <div className="lx-preview">{cam.stream ? <Cam stream={cam.stream} /> : <span>{cam.blocked ? 'Camera is off. Allow it to see yourself.' : 'Turning on your camera'}</span>}</div>
      <div className="lx-friends" role="group" aria-label="Invite friends">
        {FRIENDS.map((f) => {
          const on = invited.includes(f);
          return (
            <div key={f} className="lx-friend">
              <span className="lx-ava">{f[0]}</span><span>{f}</span>
              <button type="button" className={`lx-btn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(f)}>{on ? 'Invited' : 'Invite'}</button>
            </div>
          );
        })}
      </div>
    </Studio>
  );
}

function DemoBanner() {
  return <p className="lx-demo-tag">Demo: pretend viewers, nothing is sent</p>;
}

// your camera, or a dusk screen if the camera is off or blocked
function useCamera(on) {
  const [stream, setStream] = useState(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!on) { setStream(null); return undefined; }
    let live = true; let got = null;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => { got = s; if (live) setStream(s); else s.getTracks().forEach((t) => t.stop()); })
      .catch(() => { if (live) setBlocked(true); });
    return () => { live = false; got?.getTracks().forEach((t) => t.stop()); };
  }, [on]);
  return { stream, blocked };
}
function Cam({ stream }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref} autoPlay playsInline muted style={{ transform: 'scaleX(-1)' }} />;
}

function DemoRoom({ isHost, title, hostName, startVisibility, invited, onLeave }) {
  const [onStage, setOnStage] = useState(false); // viewer brought up
  const cam = useCamera(isHost || onStage);
  const [viewers, setViewers] = useState(isHost ? 0 : 400 + Math.floor(Math.random() * 900));
  const [chat, setChat] = useState([]);
  const [floats, setFloats] = useState([]);
  const [hands, setHands] = useState([]);
  const [guests, setGuests] = useState([]);
  const [handUp, setHandUp] = useState(false);
  const [toast, setToast] = useState('');
  const [ending, setEnding] = useState(false);
  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState(isHost ? startVisibility : 'public');
  const [guestList, setGuestList] = useState(invited); // friends who can join a friends live
  const [intro, setIntro] = useState(isHost); // the "You're now live" moment
  const endIntro = useCallback(() => setIntro(false), []);
  const seq = useRef(0);
  const lastReact = useRef(0);
  const timers = useRef([]);
  const later = useCallback((fn, ms) => { timers.current.push(setTimeout(fn, ms)); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);

  const addFloat = useCallback((id) => {
    const key = ++seq.current;
    setFloats((f) => [...f.slice(-14), { id, key, x: 66 + Math.random() * 22 }]);
    later(() => setFloats((f) => f.filter((x) => x.key !== key)), 2500);
  }, [later]);
  const addChat = useCallback((name, body, sys = false) => setChat((c) => [...c.slice(-29), { name, text: body, sys, key: ++seq.current }]), []);

  // the pretend audience: friends only in a friends live, everyone once it's public
  const crowd = isHost && visibility === 'friends' ? guestList : [...PEOPLE, ...guestList];
  const crowdRef = useRef(crowd);
  crowdRef.current = crowd;
  const visRef = useRef(visibility);
  visRef.current = visibility;
  useEffect(() => {
    addChat('', isHost ? (startVisibility === 'friends' ? 'You are live with friends. Only people you invited can join.' : 'You are live in public. Pretend viewers are joining.') : `You joined ${hostName}'s live`, true);
    if (isHost && startVisibility === 'friends') invited.forEach((f, i) => later(() => { setViewers((v) => v + 1); addChat('', `${f} joined`, true); }, 1200 + i * 900));
  }, [isHost, hostName, startVisibility, invited, addChat, later]);
  useEffect(() => {
    const tick = setInterval(() => {
      const who = crowdRef.current;
      if (!who.length) return;
      const pub = !isHost || visRef.current === 'public';
      const r = Math.random();
      if (pub) setViewers((v) => Math.max(0, v + (isHost ? Math.floor(Math.random() * 4) : Math.floor(Math.random() * 7) - 3)));
      if (r < 0.35) addChat(pick(who), pick(LINES));
      else if (r < 0.8) addFloat(pick(REACTIONS).id);
      else if (r < 0.88) { playChime(); addFloat('party'); addChat('', `${pick(who)} rang the bell`, true); }
      else if (isHost) {
        const p = pick(who);
        setHands((h) => (h.includes(p) || h.length >= 3 ? h : [...h, p]));
      }
    }, 1600);
    return () => clearInterval(tick);
  }, [isHost, addChat, addFloat]);

  const switchVisibility = (next) => {
    setVisibility(next);
    setToast(next === 'public' ? 'Your live is public. Anyone on Bell can watch.' : 'Friends only now. New people need your link.');
    if (next === 'public') addChat('', 'Your live is now public', true);
  };
  const inviteMore = () => {
    const more = FRIENDS.filter((f) => !guestList.includes(f));
    if (!more.length) { setToast('All your friends are invited'); return; }
    const f = more[0];
    setGuestList((l) => [...l, f]);
    setToast(`${f} got your link`);
    later(() => { setViewers((v) => v + 1); addChat('', `${f} joined`, true); }, 1500);
  };

  const react = (id) => {
    const now = Date.now();
    if (now - lastReact.current < 400) return;
    lastReact.current = now;
    addFloat(id);
  };
  const ring = () => { playChime(); addFloat('party'); };
  const sendChat = (e) => {
    e.preventDefault();
    const body = text.trim().slice(0, 200);
    if (!body) return;
    addChat('You', body);
    setText('');
  };
  const bringUp = (who) => {
    setHands((h) => h.filter((x) => x !== who));
    if (guests.length >= 3) { setToast('The stage holds 3 guests. Send someone back first.'); return; }
    setGuests((g) => [...g, who]);
    addChat('', `${who} joined the stage`, true);
  };
  const sendBack = (who) => setGuests((g) => g.filter((x) => x !== who));
  const removeFromLive = (who) => { setHands((h) => h.filter((x) => x !== who)); setToast(`${who} was removed from the live`); };
  const toggleHand = () => {
    const up = !handUp;
    setHandUp(up);
    if (up) {
      setToast('Hand raised. The host will bring you up.');
      later(() => { setHandUp(false); setOnStage(true); setToast("You're on stage"); }, 2500);
    }
  };

  return (
    <main className="lx lx-room" aria-label={`Live: ${title}`}>
      <div className="lx-main">
        {isHost && cam.stream ? <Cam stream={cam.stream} /> : (
          <div className="lx-wait"><div><Radio size={28} aria-hidden="true" /><p style={{ margin: '8px 16px 0' }}>{isHost ? (cam.blocked ? 'Camera is off. Allow it in your browser to see yourself.' : 'Turning on your camera') : `${hostName}'s camera`}</p></div></div>
        )}
      </div>

      <div className="lx-bar">
        <button type="button" className="lx-btn icon" aria-label="Leave the live" onClick={() => (isHost ? setEnding(true) : onLeave())}><ArrowLeft size={20} aria-hidden="true" /></button>
        <div className="lx-host"><span className="lx-ava">{(isHost ? ME : hostName)[0]}</span><span>{isHost ? 'You' : hostName}</span></div>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
          <VisibilityPill visibility={visibility} isHost={isHost} onSwitch={switchVisibility} />
          <span className="lx-badge"><span className="lx-dot" aria-hidden="true" />LIVE</span>
          <span className="lx-chip"><Users size={12} aria-hidden="true" />{viewers}</span>
        </span>
        {isHost && <button type="button" className="lx-btn danger" onClick={() => setEnding(true)}>End</button>}
      </div>
      <div style={{ position: 'absolute', top: 66, left: 14, zIndex: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {isHost && <button type="button" className="lx-btn" onClick={inviteMore}><UserPlus size={16} aria-hidden="true" />Invite friends</button>}
        <DemoBanner />
      </div>

      <div className="lx-stage">
        {guests.map((g) => (
          <div key={g} className="lx-tile" style={{ background: 'linear-gradient(160deg, #6d28d9, #155e75)' }}>
            <em>{g}</em>
            {isHost && <button type="button" aria-label={`Send ${g} back to watching`} onClick={() => sendBack(g)}><X size={14} aria-hidden="true" /></button>}
          </div>
        ))}
        {!isHost && onStage && (
          <div className="lx-tile">{cam.stream && <Cam stream={cam.stream} />}<em>You</em></div>
        )}
        {!isHost && onStage && <button type="button" className="lx-btn" onClick={() => { setOnStage(false); setToast('You left the stage'); }}>Leave stage</button>}
      </div>

      {isHost && hands.length > 0 && (
        <section className="lx-hands" aria-label="Raised hands" style={{ top: 160 }}>
          <h2>Raised hands</h2>
          {hands.map((who) => (
            <div key={who} className="lx-hand">
              <span>{who}</span>
              <button type="button" className="lx-btn primary" onClick={() => bringUp(who)}>Bring up</button>
              <button type="button" className="lx-btn icon" style={{ width: 34, height: 34 }} aria-label={`Remove ${who} from the live`} onClick={() => removeFromLive(who)}><UserMinus size={16} aria-hidden="true" /></button>
            </div>
          ))}
        </section>
      )}

      <div className="lx-chat" aria-live="polite">
        {chat.map((c) => <p key={c.key} className={c.sys ? 'sys' : ''}>{c.name && <b>{c.name} </b>}{c.text}</p>)}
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
          <label htmlFor="lxd-say" className="lx-sr">Say something</label>
          <input id="lxd-say" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder="Say something" autoComplete="off" />
        </form>
        {!isHost && !onStage && (
          <button type="button" className={`lx-btn ${handUp ? 'primary' : ''}`} aria-pressed={handUp} onClick={toggleHand}><Hand size={18} aria-hidden="true" />{handUp ? 'Hand up' : 'Join stage'}</button>
        )}
        {!isHost && <button type="button" className="lx-btn icon" aria-label="Leave the live" onClick={onLeave}><LogOut size={18} aria-hidden="true" /></button>}
      </div>

      {toast && <div className="lx-toast" role="status" style={{ top: 160 }}>{toast}</div>}
      {intro && <GoLiveIntro visibility={startVisibility} onDone={endIntro} />}

      {ending && (
        <div className="lx-wait" style={{ zIndex: 10, background: 'rgba(11, 12, 20, 0.88)' }} role="dialog" aria-modal="true" aria-labelledby="lxd-end-q">
          <div style={{ display: 'grid', gap: 14, justifyItems: 'center', color: '#f1f2f8' }}>
            <p id="lxd-end-q" style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>End this live for everyone?</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="lx-btn" onClick={() => setEnding(false)}>Keep going</button>
              <button type="button" className="lx-btn danger" onClick={onLeave}>End live</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
