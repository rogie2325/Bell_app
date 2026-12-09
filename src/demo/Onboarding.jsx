// Setting up a new account, once: who you are, your company, and how you want
// to start. One short step on screen at a time, so nothing scrolls; every step
// can be skipped. It is remembered on the account, not in the browser.
import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, Camera, Check, Contact, Globe, LayoutGrid, Loader2, Trash2, UserRound, Wand2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { uploadAvatar } from './api';
import { Avatar } from './ProfileModal';
import BellLogo from './BellLogo';
import './demo.css';

const STEPS = [
  { id: 'you', label: 'You', Icon: UserRound },
  { id: 'work', label: 'Company', Icon: Building2 },
  { id: 'start', label: 'First deck', Icon: Wand2 },
];
// where the studio opens once setup is done
const STARTS = [
  { id: 'sample', Icon: Wand2, title: 'Try a sample prospect', text: 'See a finished deck built for a made-up company, then make it yours.', to: '/demo/new?sample=1' },
  { id: 'real', Icon: Contact, title: 'Build for a real prospect', text: 'Pick a template, add who you are meeting, and let AI write the deck.', to: '/demo/new' },
  { id: 'look', Icon: LayoutGrid, title: 'Look around first', text: 'Open your studio and start when you are ready.', to: '/demo' },
];
const HEAD = {
  you: ['Welcome to Bell Live.', 'Three short steps and your studio opens. Guests see your name and photo on every call.'],
  work: ['Where do you work?', 'Your company name appears on each deck beside the prospect\'s. Your logo and colors can be added later under Your brand.'],
  start: ['How do you want to start?', 'Pick one. You can always do the others later.'],
};

export default function Onboarding() {
  const { currentUser, completeOnboarding } = useAuth();
  const navigate = useNavigate();
  const [at, setAt] = useState(0);
  const [draft, setDraft] = useState(() => ({
    displayName: currentUser?.displayName || '',
    photoURL: currentUser?.photoURL || '',
    title: currentUser?.title || '',
    company: currentUser?.company || '',
    website: currentUser?.links?.website || '',
  }));
  const [start, setStart] = useState('sample');
  const [state, setState] = useState({ busy: '', error: '' });
  const fileRef = useRef(null);
  const busy = Boolean(state.busy);
  const step = STEPS[at];
  const last = at === STEPS.length - 1;

  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setState({ busy: 'photo', error: '' });
    try {
      const url = await uploadAvatar(file);
      setDraft((d) => ({ ...d, photoURL: url }));
      setState({ busy: '', error: '' });
    } catch (err) { setState({ busy: '', error: err.message || 'That photo could not be uploaded' }); }
  };

  const go = (to) => { setState({ busy: '', error: '' }); setAt(to); };
  const next = (e) => {
    e.preventDefault();
    if (step.id === 'you' && !draft.displayName.trim()) { setState({ busy: '', error: 'Add your name. Guests see it on your calls.' }); return; }
    if (!last) { go(at + 1); return; }
    finish();
  };
  const finish = async () => {
    if (!draft.displayName.trim()) { setAt(0); setState({ busy: '', error: 'Add your name. Guests see it on your calls.' }); return; }
    setState({ busy: 'save', error: '' });
    const choice = STARTS.find((s) => s.id === start) || STARTS[0];
    try {
      await completeOnboarding(draft);
      // the building steps were just chosen here: the "How it works" guide need not open on top of them
      if (choice.id !== 'look') { try { localStorage.setItem('bell-demo-guide-v1', '1'); } catch { /* private mode */ } }
      navigate(choice.to, { replace: true });
    } catch (err) { setState({ busy: '', error: err.message || 'That did not save. Try again.' }); }
  };
  const skip = async () => {
    setState({ busy: 'skip', error: '' });
    try {
      await completeOnboarding(null);
      navigate('/demo', { replace: true });
    } catch (err) { setState({ busy: '', error: err.message || 'That did not save. Try again.' }); }
  };

  return (
    <div className="bd-welcome">
      <form className="bd-modal bd-welcome-card bd-setupflow" onSubmit={next} aria-labelledby="setup-title">
        <div className="bd-setupflow-top">
          <div className="bd-welcome-brand"><BellLogo size={40} /><span>Bell Live</span></div>
          <span className="bd-muted small">Step {at + 1} of {STEPS.length}</span>
        </div>
        <ol className="bd-modes bd-proftabs bd-setupflow-steps" aria-label="Setup steps">
          {STEPS.map(({ id, label, Icon }, i) => (
            <li key={id}>
              <button type="button" className={i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined} onClick={() => go(i)} disabled={busy || i > at}>
                {i < at ? <Check size={15} /> : <Icon size={15} />} {label}
              </button>
            </li>
          ))}
        </ol>
        <div className="bd-setupflow-head">
          <h1 id="setup-title">{HEAD[step.id][0]}</h1>
          <p className="bd-muted">{HEAD[step.id][1]}</p>
        </div>

        <div className="bd-profpanel bd-setupflow-panel" key={step.id}>
          {step.id === 'you' && (
            <>
              <div className="bd-profphoto">
                <Avatar user={currentUser} photo={draft.photoURL} name={draft.displayName} size={72} />
                <div className="bd-profphoto-actions">
                  <button type="button" className="bd-pill small" onClick={() => fileRef.current?.click()} disabled={busy}>
                    {state.busy === 'photo' ? <Loader2 className="bd-spin" size={14} /> : <Camera size={14} />} {draft.photoURL ? 'Change photo' : 'Add a photo'}
                  </button>
                  {draft.photoURL && (
                    <button type="button" className="bd-pill small" onClick={() => setDraft((d) => ({ ...d, photoURL: '' }))} disabled={busy}><Trash2 size={14} /> Remove</button>
                  )}
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
                </div>
              </div>
              <label className="bd-proffield"><span>Name</span>
                <input className="bd-input" value={draft.displayName} onChange={set('displayName')} placeholder="Your name" maxLength={60} autoComplete="name" autoFocus />
              </label>
              <label className="bd-proffield"><span>Title (optional)</span>
                <input className="bd-input" value={draft.title} onChange={set('title')} placeholder="Account executive" maxLength={80} autoComplete="organization-title" />
              </label>
            </>
          )}
          {step.id === 'work' && (
            <>
              <label className="bd-proffield"><span><Building2 size={13} /> Company</span>
                <input className="bd-input" value={draft.company} onChange={set('company')} placeholder="Your company" maxLength={80} autoComplete="organization" autoFocus />
              </label>
              <label className="bd-proffield"><span><Globe size={13} /> Website (optional)</span>
                <input className="bd-input" value={draft.website} onChange={set('website')} placeholder="yourcompany.com" inputMode="url" autoComplete="url" />
              </label>
            </>
          )}
          {step.id === 'start' && (
            <div className="bd-setupflow-starts" role="radiogroup" aria-label="How to start">
              {STARTS.map(({ id, Icon, title, text }) => (
                <button type="button" key={id} role="radio" aria-checked={start === id} className={`bd-setupflow-start${start === id ? ' on' : ''}`} onClick={() => setStart(id)} disabled={busy}>
                  <span className="bd-setupflow-icon"><Icon size={18} /></span>
                  <span className="bd-setupflow-text"><strong>{title}</strong><span>{text}</span></span>
                  <span className="bd-setupflow-tick" aria-hidden="true">{start === id && <Check size={14} />}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {state.error && <p className="bd-error" role="alert">{state.error}</p>}
        <div className="bd-proffoot">
          {at === 0
            ? <button type="button" className="bd-pill ghost" onClick={skip} disabled={busy}>{state.busy === 'skip' ? <Loader2 className="bd-spin" size={15} /> : null} Skip for now</button>
            : <button type="button" className="bd-pill" onClick={() => go(at - 1)} disabled={busy}><ArrowLeft size={15} /> Back</button>}
          <button type="submit" className="bd-pill primary" disabled={busy}>
            {state.busy === 'save' ? <Loader2 className="bd-spin" size={15} /> : null}
            {last ? 'Open my studio' : 'Next'} {state.busy !== 'save' && <ArrowRight size={15} />}
          </button>
        </div>
      </form>
    </div>
  );
}
