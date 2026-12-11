// Public lives as one sideways carousel per country, with filter badges on
// top: country and interest open a list you can search, and search finds a
// title or a host.
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Globe, Search, Sparkles, Users, X } from 'lucide-react';
import { COUNTRIES, INTERESTS, countryName, flagOf } from './places';
import { VisibilityPill } from './Studio';

function Card({ l }) {
  const body = (
    <>
      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className="lx-badge"><span className="lx-dot" aria-hidden="true" />LIVE</span>
        <span className="lx-chip"><Users size={12} aria-hidden="true" />{l.viewers}</span>
        {l.mine && l.visibility && <VisibilityPill visibility={l.visibility} />}
      </span>
      <span>
        {l.interest && <span className="lx-tag">{l.interest}</span>}
        <b>{l.title}</b>
        <small>{l.mine ? 'You' : l.host}</small>
      </span>
    </>
  );
  if (l.to) return <Link className="lx-card lx-slide" to={l.to}>{body}</Link>;
  return <button type="button" className="lx-card lx-slide" onClick={l.onOpen}>{body}</button>;
}

function Sheet({ title, options, value, onPick, onClose }) {
  const [q, setQ] = useState('');
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="lx-studio" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="lx-studio-card">
        <div className="lx-studio-top">
          <h2 style={{ fontSize: 26 }}>{title}</h2>
          <button type="button" className="lx-btn icon" aria-label="Close" onClick={onClose}><X size={18} aria-hidden="true" /></button>
        </div>
        <label className="lx-search">
          <Search size={16} aria-hidden="true" />
          <span className="lx-sr">Search {title.toLowerCase()}</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" autoComplete="off" />
        </label>
        <div className="lx-options">
          <button type="button" className={!value ? 'on' : ''} onClick={() => onPick('')}>All<span>{options.reduce((a, o) => a + o.count, 0)}</span></button>
          {shown.map((o) => (
            <button key={o.id} type="button" className={value === o.id ? 'on' : ''} onClick={() => onPick(o.id)}><em>{o.flag && <i aria-hidden="true">{o.flag}</i>}{o.label}</em><span>{o.count}</span></button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LiveFeed({ lives }) {
  const [country, setCountry] = useState('');
  const [interest, setInterest] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(''); // country | interest | search

  const count = (key) => lives.reduce((m, l) => { if (l[key]) m[l[key]] = (m[l[key]] || 0) + 1; return m; }, {});
  const countryOptions = useMemo(() => Object.entries(count('country')).map(([id, n]) => ({ id, label: countryName(id), flag: flagOf(id), count: n })).sort((a, b) => b.count - a.count), [lives]); // eslint-disable-line react-hooks/exhaustive-deps
  const interestOptions = useMemo(() => Object.entries(count('interest')).map(([id, n]) => ({ id, label: id, count: n })).sort((a, b) => INTERESTS.indexOf(a.id) - INTERESTS.indexOf(b.id)), [lives]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = query.trim().toLowerCase();
  const shown = lives.filter((l) => (!country || l.country === country) && (!interest || l.interest === interest)
    && (!q || `${l.title} ${l.host}`.toLowerCase().includes(q)));
  const rows = Object.values(shown.reduce((m, l) => {
    const k = l.country || '';
    (m[k] = m[k] || { code: k, lives: [], viewers: 0 }).lives.push(l);
    m[k].viewers += l.viewers || 0;
    return m;
  }, {})).sort((a, b) => b.viewers - a.viewers);
  rows.forEach((r) => r.lives.sort((a, b) => b.viewers - a.viewers));

  const anyFilter = country || interest || q;
  return (
    <>
      <div className="lx-filters" role="toolbar" aria-label="Filter lives">
        <button type="button" className={`lx-filter ${country ? 'on' : ''}`} onClick={() => setOpen('country')}><Globe size={15} aria-hidden="true" />{country ? `${flagOf(country)} ${countryName(country)}` : 'Country'}<ChevronDown size={15} aria-hidden="true" /></button>
        <button type="button" className={`lx-filter ${interest ? 'on' : ''}`} onClick={() => setOpen('interest')}><Sparkles size={15} aria-hidden="true" />{interest || 'Interest'}<ChevronDown size={15} aria-hidden="true" /></button>
        {open === 'search' || q ? (
          <label className="lx-filter on lx-filter-search">
            <Search size={15} aria-hidden="true" />
            <span className="lx-sr">Search lives</span>
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} onBlur={() => { if (!query) setOpen(''); }} placeholder="Title or host" />
          </label>
        ) : (
          <button type="button" className="lx-filter" onClick={() => setOpen('search')}><Search size={15} aria-hidden="true" />Search</button>
        )}
        {anyFilter && <button type="button" className="lx-filter" aria-label="Clear filters" onClick={() => { setCountry(''); setInterest(''); setQuery(''); setOpen(''); }}><X size={15} aria-hidden="true" />Clear</button>}
      </div>

      {rows.length === 0 ? (
        <div className="lx-empty">{lives.length ? 'No lives match those filters.' : 'Nobody is live in public right now.'}</div>
      ) : rows.map((r) => (
        <section key={r.code} className="lx-row" aria-label={`Lives in ${countryName(r.code)}`}>
          <h2 className="lx-row-h"><span className="lx-flag" aria-hidden="true">{flagOf(r.code)}</span>{countryName(r.code)}<small>{r.lives.length} live</small></h2>
          <div className="lx-rail">
            {r.lives.map((l) => <Card key={l.id} l={l} />)}
          </div>
        </section>
      ))}

      {open === 'country' && <Sheet title="Country" options={countryOptions} value={country} onPick={(v) => { setCountry(v); setOpen(''); }} onClose={() => setOpen('')} />}
      {open === 'interest' && <Sheet title="Interest" options={interestOptions} value={interest} onPick={(v) => { setInterest(v); setOpen(''); }} onClose={() => setOpen('')} />}
    </>
  );
}

export { COUNTRIES };
