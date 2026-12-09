// The first screen for someone who arrived from an invitation email: their
// name, a password, and the 18-or-over confirmation every member gives. Once
// saved, the studio opens.
import React, { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import BellLogo from './BellLogo';
import './demo.css';

export default function InviteWelcome() {
  const { currentUser, completeInvite, logout } = useAuth();
  const [name, setName] = useState(currentUser?.displayName || '');
  const [password, setPassword] = useState('');
  const [adult, setAdult] = useState(false);
  const [state, setState] = useState({ busy: false, error: '' });

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setState({ busy: false, error: 'Add your name. Guests see it on your calls.' }); return; }
    if (password.length < 8) { setState({ busy: false, error: 'Choose a password with at least 8 characters.' }); return; }
    if (!adult) { setState({ busy: false, error: 'Bell Live is for people 18 and over. Tick the box to continue.' }); return; }
    setState({ busy: true, error: '' });
    try {
      await completeInvite({ displayName: name, password });
    } catch (err) {
      setState({ busy: false, error: err.message || 'That did not save. Try again.' });
    }
  };

  return (
    <div className="bd-welcome">
      <form className="bd-modal bd-welcome-card" onSubmit={submit} aria-labelledby="welcome-title">
        <div className="bd-welcome-brand"><BellLogo size={44} /><span>Bell Live</span></div>
        <h1 id="welcome-title">You're in.</h1>
        <p className="bd-muted">Finish your account and your studio opens. You're signing in as {currentUser?.email}.</p>
        <label className="bd-proffield"><span>Your name</span>
          <input className="bd-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={60} autoComplete="name" disabled={state.busy} />
        </label>
        <label className="bd-proffield"><span>Password</span>
          <input className="bd-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" disabled={state.busy} />
        </label>
        <label className="bd-welcome-check">
          <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} disabled={state.busy} />
          <span>I'm 18 or over</span>
        </label>
        {state.error && <p className="bd-error" role="alert">{state.error}</p>}
        <div className="bd-proffoot">
          <button type="button" className="bd-pill" onClick={() => logout()} disabled={state.busy}>Not you? Sign out</button>
          <button type="submit" className="bd-pill primary" disabled={state.busy}>
            {state.busy ? <Loader2 className="bd-spin" size={15} /> : <ArrowRight size={15} />} Open my studio
          </button>
        </div>
      </form>
    </div>
  );
}
