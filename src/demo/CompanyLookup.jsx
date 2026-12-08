// Company field that searches the member's connected CRMs as they type.
// Free text always works; picking a result imports it.
import React, { useEffect, useRef, useState } from 'react';
import { Building2, Loader2, UserRound } from 'lucide-react';
import { postJson } from './api';
import { CRM_PROVIDERS } from './crmProviders';
import { CrmLogo } from './CrmLogo';
import FloatingList from './FloatingList';

export default function CompanyLookup({ value, onChange, onPick, enabled, className = '' }) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const [picking, setPicking] = useState('');
  const wrapRef = useRef(null);
  const typedRef = useRef(false);

  useEffect(() => {
    const q = (value || '').trim();
    if (!enabled || !typedRef.current || q.length < 2) { setResults([]); return undefined; }
    let cancelled = false;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const { results: r } = await postJson('/api/crm', { action: 'lookup', query: q });
        if (!cancelled) { setResults(r); setActive(0); }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [value, enabled]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target) && !e.target.closest?.('.bd-float')) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const choose = async (r) => {
    setPicking(`${r.kind}:${r.id}`);
    try {
      const { prospect } = await postJson('/api/crm', { action: 'get', id: r.id, kind: r.kind, connectionId: r.connectionId });
      const label = CRM_PROVIDERS.find((p) => p.id === r.provider)?.name || r.provider;
      typedRef.current = false;
      setOpen(false);
      onPick(prospect, label);
    } finally {
      setPicking('');
    }
  };

  const onKey = (e) => {
    if (!open || !results.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(results[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  const companies = results.filter((r) => r.kind === 'company');
  const people = results.filter((r) => r.kind === 'contact');
  const row = (r) => {
    const i = results.indexOf(r);
    const provider = CRM_PROVIDERS.find((p) => p.id === r.provider);
    return (
      <li key={`${r.kind}:${r.connectionId}:${r.id}`} role="option" aria-selected={i === active} className={`bd-lookup-row ${i === active ? 'active' : ''}`}
        onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); choose(r); }}>
        <span className="bd-lookup-icon">{r.kind === 'company' ? <Building2 size={15} /> : <UserRound size={15} />}</span>
        <span className="bd-lookup-text"><strong>{r.name}</strong>{r.detail && <span>{r.detail}</span>}</span>
        {picking === `${r.kind}:${r.id}` ? <Loader2 className="bd-spin" size={15} /> : provider && <CrmLogo provider={provider} size={22} />}
      </li>
    );
  };
  const showList = open && enabled && (value || '').trim().length >= 2 && (busy || results.length > 0);

  return (
    <div className="bd-combo" ref={wrapRef}>
      <input
        className={`bd-input ${className}`}
        placeholder={enabled ? 'Company (searches your CRM)' : 'Company'}
        value={value}
        onChange={(e) => { typedRef.current = true; onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        role="combobox"
        aria-expanded={showList}
        aria-autocomplete="list"
      />
      {busy && <span className="bd-combo-toggle" aria-hidden="true"><Loader2 className="bd-spin" size={15} /></span>}
      {showList && (
        <FloatingList anchorRef={wrapRef} maxHeight={300}>
        <ul className="bd-combo-list bd-lookup" role="listbox">
          {busy && !results.length && <li className="bd-combo-hint">Searching your CRM</li>}
          {companies.length > 0 && <li className="bd-combo-hint">Companies</li>}
          {companies.map(row)}
          {people.length > 0 && <li className="bd-combo-hint">People</li>}
          {people.map(row)}
        </ul>
        </FloatingList>
      )}
    </div>
  );
}
