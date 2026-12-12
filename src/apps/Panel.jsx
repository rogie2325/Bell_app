// The presenter's side panel inside Zoom or Meet: only the presenter sees it.
// Sign-in and deck choice, cues (notes, back, present, next, jump strip),
// Bella, and the one button that puts the demo in front of the call.
import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, Link2, Loader2, Lock, LogOut, MessagesSquare, MonitorUp, MonitorX, Presentation, Send, Sparkles } from 'lucide-react';
import { SAMPLE, QUICK } from './sampleDeck';

export default function Panel({ platform, p, onStage, onShow, onStop, busy, error, viewer }) {
  const [tab, setTab] = useState('cues');
  const [signingIn, setSigningIn] = useState(false);
  const { account, deck, state, setState, count } = p;
  const index = Math.min(state.index, count - 1);
  const cue = deck.publicDeck.cues[index];
  const talk = state.mode === 'talk';
  const next = () => setState((s) => (s.mode === 'talk' ? { ...s, mode: 'present' } : { ...s, index: Math.min(count - 1, s.index + 1) }));
  const prev = () => setState((s) => ({ ...s, mode: 'present', index: Math.max(0, s.index - 1) }));

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => { if (account.user) setSigningIn(false); }, [account.user]);

  const name = account.user?.user_metadata?.display_name || account.user?.email || 'You';
  const showLabel = platform === 'zoom' ? 'Show on my camera' : 'Show to everyone';
  return (
    <aside className="ba-panel">
      <header className="ba-head">
        <div className="ba-you">
          <span className="ba-avatar">{name[0].toUpperCase()}</span>
          <span className={`ba-dot${onStage ? ' live' : ''}`} />
          <b>{onStage ? 'On stage' : 'Only you see this'}</b>
          {account.user
            ? <button type="button" className="ba-mini" onClick={account.signOut} aria-label="Sign out" title="Sign out"><LogOut size={15} /></button>
            : account.ready && account.user === null && <button type="button" className="ba-signin-pill" onClick={() => setSigningIn((v) => !v)}>Sign in</button>}
        </div>
        {account.user && <DeckPicker p={p} />}
        {!signingIn && (
          <div className="ba-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'cues'} className={tab === 'cues' ? 'on' : ''} onClick={() => setTab('cues')}><Presentation size={15} /> Cues</button>
            <button type="button" role="tab" aria-selected={tab === 'bella'} className={tab === 'bella' ? 'on' : ''} onClick={() => setTab('bella')}><Sparkles size={15} /> Bella</button>
          </div>
        )}
      </header>

      {signingIn ? <SignIn account={account} onCancel={() => setSigningIn(false)} /> : tab === 'cues' ? (
        <div className="ba-body">
          <button type="button" className={`ba-stagebtn${onStage ? ' on' : ''}`} onClick={onStage ? onStop : onShow} disabled={busy}>
            {onStage ? <MonitorX size={18} /> : <MonitorUp size={18} />}
            {onStage ? 'Stop showing' : showLabel}
          </button>
          {error && <p className="ba-error">{error}</p>}
          {viewer && <ViewerLink url={viewer} />}

          <div className="ba-cue">
            <span className="ba-tag">{String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</span>
            <h3>{talk ? 'Ready when you are' : cue.title}</h3>
            <p>{talk ? `Up first: ${cue.title}` : deck.notes[index] || 'No notes for this cue.'}</p>
          </div>

          <div className="ba-controls">
            <button type="button" className="ba-icon" onClick={prev} aria-label="Previous cue"><ChevronLeft size={18} /></button>
            <button type="button" className="ba-present" onClick={() => setState((s) => ({ ...s, mode: talk ? 'present' : 'talk' }))}>
              {talk ? <Presentation size={16} /> : <MessagesSquare size={16} />}{talk ? 'Present' : 'Back to talk'}
            </button>
            <button type="button" className="ba-icon" onClick={next} aria-label="Next cue"><ChevronRight size={18} /></button>
          </div>

          <div className="ba-strip" role="list" aria-label="Jump to a cue">
            {deck.publicDeck.cues.map((c, i) => (
              <button type="button" role="listitem" key={`${c.id}-${i}`} title={c.title} onClick={() => setState((s) => ({ ...s, index: i, mode: 'present' }))}
                className={i === index ? (talk ? 'current' : 'active') : i < index ? 'done' : ''}>
                {String(i + 1).padStart(2, '0')}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <Bella p={p} key={deck.key} />
      )}
    </aside>
  );
}

function DeckPicker({ p }) {
  return (
    <div className="ba-deckrow">
      <select value={p.deck.key} onChange={(e) => p.pickDeck(e.target.value)} disabled={p.loadingDeck} aria-label="Deck">
        <option value={SAMPLE.key}>{SAMPLE.title}</option>
        {p.decks.map((d) => <option key={d.id} value={d.id}>{d.shared ? `${d.title} (team)` : d.title}</option>)}
      </select>
      {p.loadingDeck && <Loader2 size={16} className="ba-spin" />}
      {p.deckError && <p className="ba-error">{p.deckError}</p>}
    </div>
  );
}

function SignIn({ account, onCancel }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true); setError('');
    try { await account.signIn(email, password); } catch (err) { setError(err.message || "Couldn't sign in. Try again."); } finally { setBusy(false); }
  };
  return (
    <form className="ba-body ba-signin" onSubmit={submit}>
      <img src="/brand/bell-mark.svg" alt="" width="40" height="40" />
      <b>Sign in to Bell</b>
      <input type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p className="ba-error">{error}</p>}
      <button type="submit" className="ba-stagebtn" disabled={busy || !email.trim() || !password}>{busy ? <Loader2 size={18} className="ba-spin" /> : 'Sign in'}</button>
      <a className="ba-link" href="/demo" target="_blank" rel="noopener">Forgot password or no account</a>
      <button type="button" className="ba-link" onClick={onCancel}>Not now</button>
    </form>
  );
}

function Bella({ p }) {
  const { account, deck, state, free } = p;
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages, busy]);

  if (free) {
    return (
      <div className="ba-body ba-locked">
        <Lock size={22} />
        <b>Bella is on paid plans</b>
        <p>Answers to objections and next questions, right in this panel.</p>
      </div>
    );
  }
  // Signed out, the preview shows sample answers for the sample deck.
  const live = Boolean(account.user);
  const send = async (q) => {
    const text = (q ?? draft).trim();
    if (!text || busy) return;
    setDraft('');
    setError('');
    const history = [...messages, { role: 'user', content: text }];
    setMessages(history);
    if (!live) {
      const quick = QUICK.find((x) => x.ask === text);
      setMessages([...history, { role: 'assistant', content: quick ? quick.answer : 'Sign in to ask Bella your own questions.' }]);
      return;
    }
    setBusy(true);
    try {
      const withNotes = { ...deck.publicDeck, cues: deck.publicDeck.cues.map((c, i) => ({ ...c, notes: deck.notes[i] || '' })) };
      const { text: answer } = await account.ask({
        messages: history, deck: withNotes, brief: deck.brief, prospect: deck.prospect,
        cueIndex: state.mode === 'present' ? state.index : null, transcript: '',
      });
      setMessages((m) => [...m, { role: 'assistant', content: answer }]);
    } catch (e) {
      setError(e.message || "Bella couldn't answer. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="ba-body ba-bella">
      <div className="ba-chat">
        {messages.length === 0 && <p className="ba-hint">Only you see Bella's answers.</p>}
        {messages.map((m, i) => <div key={i} className={`ba-msg ${m.role === 'user' ? 'me' : 'bella'}`}>{m.content}</div>)}
        {busy && <div className="ba-msg bella"><Loader2 size={15} className="ba-spin" /></div>}
        {error && <p className="ba-error">{error}</p>}
        <div ref={endRef} />
      </div>
      {!draft.trim() && (
        <div className="ba-quick">
          {QUICK.map((q) => <button type="button" key={q.id} disabled={busy} onClick={() => send(q.ask)}>{q.label}</button>)}
        </div>
      )}
      <form className="ba-ask" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask Bella" />
        <button type="submit" disabled={busy || !draft.trim()} aria-label="Send"><Send size={16} /></button>
      </form>
    </div>
  );
}

// Camera Mode is only video, so this link gives people in the call the slides
// they can tap. Zoom's panel may block the clipboard, so the link is selectable too.
function ViewerLink({ url }) {
  const field = useRef(null);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); }
    catch { field.current?.select(); try { document.execCommand('copy'); } catch { /* left selected */ } }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="ba-viewer">
      <span className="ba-viewer-label"><Link2 size={14} /> Viewer link for the chat</span>
      <div className="ba-viewer-row">
        <input ref={field} readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Viewer link" />
        <button type="button" className="ba-mini" onClick={copy} aria-label="Copy viewer link">{copied ? <Check size={15} /> : <Copy size={15} />}</button>
      </div>
    </div>
  );
}
