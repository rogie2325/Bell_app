// Bell Live home: lives on now, and the studio to start your own. It is dark
// with a red dot on purpose, and the switch at the top goes back to Community
// (the private studio and calls), so people always know which side they're on.
// A live starts with friends; only public lives show in the feed.
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Radio } from 'lucide-react';
import { postJson } from '../demo/api';
import LiveBell from './LiveBell';
import FeatureBadges from './FeatureBadges';
import Studio from './Studio';
import LiveFeed from './LiveFeed';
import { useLiveChrome } from './chrome';
import './live.css';

const POLL_MS = 15000;

export default function LiveHome() {
  const navigate = useNavigate();
  const [lives, setLives] = useState(null);
  const [studio, setStudio] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useLiveChrome();

  useEffect(() => {
    document.title = 'Bell Live';
    let on = true;
    const load = () => postJson('/api/live', { action: 'list' })
      .then((d) => { if (on) { setLives(d.lives || []); setError(''); } })
      .catch((e) => { if (on) { setLives((l) => l || []); setError(e.message); } });
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, POLL_MS);
    return () => { on = false; clearInterval(t); };
  }, []);

  const start = async ({ title, visibility, interest }) => {
    setBusy(true);
    setError('');
    try {
      const { roomName } = await postJson('/api/live', { action: 'start', title, visibility, interest });
      navigate(`/demo/live/${encodeURIComponent(roomName)}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="lx">
      <div className="lx-horizon" aria-hidden="true" />
      <div className="lx-home">
        <FeatureBadges />
        <header className="lx-top">
          <div className="lx-brandbox">
              <div className="lx-brand"><LiveBell size={52} /> Bell <span className="lx-livetag"><span className="lx-dot" aria-hidden="true" />Live</span></div>
              <p className="lx-tagline">Your Virtual Lifestyle At Ease</p>
            </div>
          <nav className="lx-switch" aria-label="Community or Live">
            <Link to="/demo">Community</Link>
            <span aria-current="page"><span className="lx-dot" aria-hidden="true" />Live</span>
          </nav>
        </header>

        <div className="lx-go-row">
          <p>Start with friends. Go public when you're ready.</p>
          <button type="button" className="lx-btn primary lx-big" onClick={() => setStudio(true)}><Radio size={20} aria-hidden="true" />Go live</button>
        </div>
        {error && !studio && <p className="lx-err" role="alert">{error}</p>}

        <h2 className="lx-h"><Globe size={16} color="#22d3ee" aria-hidden="true" />Public lives</h2>
        {lives !== null && (
          <LiveFeed lives={lives.map((l) => ({ ...l, id: l.roomName, to: `/demo/live/${encodeURIComponent(l.roomName)}` }))} />
        )}
      </div>
      {studio && <Studio onStart={start} onClose={() => { setStudio(false); setError(''); }} busy={busy} error={error} />}
    </main>
  );
}
