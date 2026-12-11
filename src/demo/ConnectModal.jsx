// Bell's own "connect a service" window. Calendars and CRMs sign in on the
// service's own page in a small window; note takers give a key instead.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, ChevronLeft, ExternalLink, Loader2, Lock, Plug, X } from 'lucide-react';
import { siGooglecalendar } from 'simple-icons';
import { postJson } from './api';
import { CRM_PROVIDERS } from './crmProviders';
import { CrmLogo } from './CrmLogo';
import './schedule.css';

const crm = (id) => CRM_PROVIDERS.find((p) => p.id === id);
// `key`: where to find the key, for services that use one instead of a sign-in
const SERVICES = {
  'google-calendar': { name: 'Google Calendar', by: 'Google', icon: siGooglecalendar, color: '#4285F4', about: 'Add calls to your Google calendar' },
  outlook: { name: 'Outlook', by: 'Microsoft', mono: 'O', color: '#0F6CBD', about: 'Add calls to your Outlook calendar' },
  hubspot: { ...crm('hubspot'), by: 'HubSpot', about: 'Import prospects from HubSpot' },
  salesforce: { ...crm('salesforce'), by: 'Salesforce', about: 'Import prospects from Salesforce' },
  fireflies: { name: 'Fireflies', mono: 'F', color: '#7C3AED', about: 'Import your meeting notes', key: ['In Fireflies, open Settings, then Developer settings, and copy your API key.', 'https://app.fireflies.ai/'] },
  fathom: { name: 'Fathom', mono: 'F', color: '#0E7490', about: 'Import your meeting notes', key: ['In Fathom, open Settings, find API Access, then generate an API key.', 'https://fathom.video/'] },
  granola: { name: 'Granola', mono: 'G', color: '#4D7C0F', about: 'Import your meeting notes', key: ['In the Granola app, open Settings, then Connectors, then API keys. Granola needs its Business plan for this.', ''] },
};
const PROBLEMS = {
  blocked_by_browser: 'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.',
  resource_capped: 'New connections are paused right now. Please try again later.',
  connection_validation_failed: 'That account could not be connected. Try again, or use a different account.',
  connection_test_failed: 'That key was not accepted. Copy it again and check there are no spaces.',
};

export default function ConnectModal({ path, provider, onDone }) {
  const [session, setSession] = useState(null); // { nango, options: [{ provider, id }] }
  const [picked, setPicked] = useState(provider || '');
  const [busy, setBusy] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [error, setError] = useState('');
  const attempt = useRef(0); // a cancelled sign-in must not report back later
  const alive = useRef(true);

  // Ready before anything is clicked: Safari only lets a window open during the click itself.
  const load = async () => {
    try {
      const [{ token, options }, { default: Nango }] = await Promise.all([postJson(path, { action: 'session', ...(provider ? { provider } : {}) }), import('@nangohq/frontend')]);
      if (!alive.current) return;
      const known = options.filter((o) => SERVICES[o.provider]);
      setSession({ nango: new Nango({ connectSessionToken: token, width: 560, height: 720 }), options: known });
      if (known.length === 1) setPicked(known[0].provider);
    } catch (e) { if (alive.current) setError(e.message); }
  };
  useEffect(() => {
    alive.current = true;
    load();
    return () => { alive.current = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = () => { attempt.current += 1; session?.nango.clear(); setBusy(false); };
  const close = () => { cancel(); onDone(false); };
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });
  useEffect(() => {
    // ahead of the window underneath, so Escape closes only this one
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); closeRef.current(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const service = SERVICES[picked];
  // Not async before auth(), so the window opens inside the click.
  const connect = () => {
    const option = session?.options.find((o) => o.provider === picked);
    if (!option || busy) return;
    const mine = attempt.current += 1;
    setBusy(true);
    setError('');
    session.nango.auth(option.id, service.key ? { credentials: { apiKey: apiKey.trim() } } : undefined).then(
      () => { if (mine === attempt.current) onDone(true); },
      (e) => {
        if (mine !== attempt.current) return;
        console.error('Connect failed:', e.type, e.message);
        setBusy(false);
        setError(PROBLEMS[e.type] || (service.key ? PROBLEMS.connection_test_failed : `${service.by} did not finish connecting. Try again.`));
        load(); // a used or expired session cannot be tried twice
      },
    );
  };
  const loading = !session && !error;

  return createPortal(
    <div className="bd-modal-scrim cn-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="bd-modal cn-modal" role="dialog" aria-modal="true" aria-label={service ? `Connect ${service.name}` : 'Connect a service'}>
        <header>
          {service ? <CrmLogo provider={service} size={40} /> : <span className="bd-modal-icon"><Plug size={16} /></span>}
          <div><strong>{service ? `Connect ${service.name}` : 'Choose a service'}</strong><span className="bd-muted small">{service ? service.about : 'You sign in on the next step'}</span></div>
          <button type="button" className="bd-icon" onClick={close} aria-label="Close"><X size={16} /></button>
        </header>

        {loading && !service && <div className="bd-loading"><Loader2 className="bd-spin" size={20} aria-label="Loading" /></div>}

        {session && !service && (
          <div className="cn-list">
            {session.options.map((o) => (
              <button type="button" key={o.id} className="cn-option" onClick={() => setPicked(o.provider)}>
                <CrmLogo provider={SERVICES[o.provider]} size={38} />
                <span><strong>{SERVICES[o.provider].name}</strong><em>{SERVICES[o.provider].about}</em></span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        {service && (
          <form className="cn-form" onSubmit={(e) => { e.preventDefault(); connect(); }}>
            {service.key ? (
              <>
                <p>{service.key[0]} {service.key[1] && <a href={service.key[1]} target="_blank" rel="noreferrer">Open {service.name} <ExternalLink size={12} aria-hidden="true" /></a>}</p>
                <input className="bd-input" type="password" autoComplete="off" spellCheck="false" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={`${service.name} key`} aria-label={`${service.name} key`} autoFocus />
              </>
            ) : <p>{busy ? `Finish signing in to ${service.by} in the window that opened.` : `A small window opens so you can sign in to ${service.by}. Bell Live never sees your password.`}</p>}
            {error && <p className="bd-error" role="alert">{error}</p>}
            <div className="cn-foot">
              {busy ? <button type="button" className="bd-pill" onClick={cancel}>Cancel</button>
                : !provider && session?.options.length > 1 ? <button type="button" className="bd-pill" onClick={() => { setPicked(''); setApiKey(''); setError(''); }}><ChevronLeft size={15} /> Back</button>
                  : <span className="cn-safe"><Lock size={13} aria-hidden="true" /> You can disconnect any time</span>}
              <button type="submit" className="bd-pill primary" disabled={!session || busy || (service.key && !apiKey.trim())}>
                {busy || loading ? <Loader2 className="bd-spin" size={15} /> : null} {busy ? (service.key ? 'Checking' : `Waiting for ${service.by}`) : service.key ? 'Connect' : `Continue to ${service.by}`}
              </button>
            </div>
          </form>
        )}
        {!service && error && <div className="cn-foot"><p className="bd-error" role="alert">{error}</p><button type="button" className="bd-pill small" onClick={() => { setError(''); load(); }}>Try again</button></div>}
      </div>
    </div>,
    document.body,
  );
}
