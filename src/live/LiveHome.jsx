// Bell Live home: what is live now, and a way to go live yourself. It is dark
// with a red dot on purpose, and the switch at the top goes back to Community
// (the private studio and calls), so people always know which side they're on.
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Radio, Users } from 'lucide-react';
import { postJson } from '../demo/api';
import BellLogo from '../demo/BellLogo';
import './live.css';

const POLL_MS = 15000;

export default function LiveHome() {
  const navigate = useNavigate();
  const [lives, setLives] = useState(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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

  const goLive = async (e) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const { roomName } = await postJson('/api/live', { action: 'start', title: title.trim() });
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
        <header className="lx-top">
          <div className="lx-brand"><BellLogo size={34} /> Bell</div>
          <nav className="lx-switch" aria-label="Community or Live">
            <Link to="/demo">Community</Link>
            <span aria-current="page"><span className="lx-dot" aria-hidden="true" />Live</span>
          </nav>
        </header>

        <p className="lx-note"><Globe size={16} color="#22d3ee" aria-hidden="true" /> Public. Anyone on Bell can watch.</p>

        <form className="lx-go" onSubmit={goLive}>
          <label htmlFor="lx-title" className="lx-sr">Title of your live</label>
          <input id="lx-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="What's your live about?" autoComplete="off" />
          <button type="submit" className="lx-btn primary" disabled={!title.trim() || busy}><Radio size={18} aria-hidden="true" />{busy ? 'Starting' : 'Go live'}</button>
        </form>
        {error && <p className="lx-err" role="alert">{error}</p>}

        {lives === null ? null : lives.length === 0 ? (
          <div className="lx-empty">Nobody is live right now. Be the first.</div>
        ) : (
          <div className="lx-grid">
            {lives.map((l) => (
              <Link key={l.roomName} className="lx-card" to={`/demo/live/${encodeURIComponent(l.roomName)}`}>
                <span style={{ display: 'flex', gap: 6 }}>
                  <span className="lx-badge"><span className="lx-dot" aria-hidden="true" />LIVE</span>
                  <span className="lx-chip"><Users size={12} aria-hidden="true" />{l.viewers}</span>
                </span>
                <span>
                  <b>{l.title}</b>
                  <small>{l.mine ? 'You' : l.host}</small>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
