// The team's join link: make one, copy it, replace it or switch it off. Anyone who
// opens it can join as a member while the team has free seats.
import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Link2, Loader2, RotateCw, X } from 'lucide-react';
import { postJson } from './api';

export default function TeamLink() {
  const [link, setLink] = useState(undefined); // undefined while loading, null when there is none
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef(0);
  useEffect(() => {
    let on = true;
    postJson('/api/team', { action: 'link' }).then((r) => { if (on) setLink(r.link); }).catch((e) => { if (on) { setLink(null); setError(e.message); } });
    return () => { on = false; clearTimeout(timer.current); };
  }, []);

  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2200);
    } catch { setError('Your browser would not copy it. Select the link and copy it yourself.'); }
  };
  const change = async (action) => {
    setBusy(action); setError('');
    try {
      const r = await postJson('/api/team', { action });
      setLink(r.link);
      if (r.link) await copy(r.link);
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };

  return (
    <div className="tl">
      <div className="tl-or"><span>or share a link</span></div>
      {link ? (
        <div className="tl-row">
          <Link2 size={16} aria-hidden="true" />
          <input readOnly value={link} aria-label="Team join link" onFocus={(e) => e.target.select()} />
          <button type="button" className="tl-copy" onClick={() => copy(link)}>{copied ? <Check size={15} strokeWidth={3} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy'}</button>
          <button type="button" className="bd-icon" onClick={() => change('newlink')} disabled={Boolean(busy)} aria-label="Make a new link" title="Make a new link. The old one stops working.">{busy === 'newlink' ? <Loader2 className="bd-spin" size={15} /> : <RotateCw size={15} />}</button>
          <button type="button" className="bd-icon" onClick={() => change('nolink')} disabled={Boolean(busy)} aria-label="Switch the link off" title="Switch the link off">{busy === 'nolink' ? <Loader2 className="bd-spin" size={15} /> : <X size={15} />}</button>
        </div>
      ) : (
        <button type="button" className="bd-pill tl-make" onClick={() => change('newlink')} disabled={Boolean(busy) || link === undefined}>{busy || link === undefined ? <Loader2 className="bd-spin" size={15} /> : <Link2 size={15} />} Create a join link</button>
      )}
      <p className="bd-muted small">{error || 'Anyone with the link can join as a member. They need a Bell Live account.'}</p>
    </div>
  );
}
