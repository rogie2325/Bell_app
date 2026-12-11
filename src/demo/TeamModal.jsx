// Your team: who is in it, who is invited, and the team's name and brand.
// One tab on screen at a time, and long lists turn pages, so nothing scrolls.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CreditCard, ChevronLeft, ChevronRight, Loader2, LogOut, Palette, Send, Settings, Shield, Trash2, UserRound, UsersRound, X } from 'lucide-react';
import { postJson } from './api';
import { cachedBrandKit } from './brandKit';
import { isEmail, splitEmails } from './calendar';
import PlanPanel from './PlanPanel';
import TeamLink from './TeamLink';
import { Avatar } from './ProfileModal';
import './schedule.css';

const PAGE = 4;
const ROLE = { owner: 'Owner', admin: 'Admin', member: 'Member' };
const SENT = { email: 'invitation emailed', account: 'already on Bell, they will see it in their studio', failed: 'added, but the email could not be sent' };

export default function TeamModal({ data, onChange, onClose }) {
  const { team, members = [], invites = [] } = data;
  const manage = team && team.role !== 'member';
  const [tab, setTab] = useState(team?.billing && team.plan === 'unpaid' ? 'plan' : 'people');
  const [page, setPage] = useState(0);
  const [name, setName] = useState(team?.name || '');
  const [emails, setEmails] = useState('');
  const [role, setRole] = useState('member');
  const [sure, setSure] = useState('');
  const [typed, setTyped] = useState('');
  const [results, setResults] = useState(null);
  const [state, setState] = useState({ busy: '', error: '' });
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const act = async (action, body = {}, key = action) => {
    setState({ busy: key, error: '' });
    try {
      const out = await postJson('/api/team', { action, ...body });
      onChange(out);
      setState({ busy: '', error: '' });
      return out;
    } catch (e) { setState({ busy: '', error: e.message }); return null; }
  };
  const twice = (key, run) => { if (sure === key) { setSure(''); run(); } else { setSure(key); setTimeout(() => setSure((s) => (s === key ? '' : s)), 3500); } };
  const busy = Boolean(state.busy);

  const invite = async () => {
    const all = splitEmails(emails);
    const bad = all.find((e) => !isEmail(e));
    if (!all.length || bad) { setState({ busy: '', error: bad ? `${bad} doesn't look like an email address.` : 'Add at least one email address.' }); return; }
    const out = await act('invite', { emails: all, role });
    if (out) { setResults(out.results); setEmails(''); }
  };

  const people = [...members.map((m) => ({ ...m, key: m.id })), ...(manage ? invites.map((i) => ({ ...i, key: i.id, waiting: true })) : [])];
  const pages = Math.max(1, Math.ceil(people.length / PAGE));
  const at = Math.min(page, pages - 1);
  const free = team ? team.seats - members.length - invites.length : 0;
  const TABS = [['people', 'People', UsersRound], ...(manage ? [['invite', 'Invite', Send], ['settings', 'Settings', Settings]] : []), ...(team?.billing ? [['plan', 'Plan', CreditCard]] : [])];

  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bd-modal sc-modal tm-modal" role="dialog" aria-modal="true" aria-label="Your team">
        <header>
          <span className="bd-modal-icon"><UsersRound size={16} /></span>
          <div><strong>{team ? team.name : 'Start a team'}</strong><span className="bd-muted small">{team ? (team.plan === 'unpaid' ? 'Pick a plan to get going' : team.unlimited ? `${members.length} ${members.length === 1 ? 'person' : 'people'}, no limit` : `${team.planName}, ${members.length} of ${team.seats} ${team.seats === 1 ? 'seat' : 'seats'} used`) : 'Share presentations and your brand with the people you work with'}</span></div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>

        {!team && (
          <form className="tm-form" onSubmit={(e) => { e.preventDefault(); act('create', { name }); }}>
            <label className="bd-proffield"><span>Team name</span><input className="bd-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your company" maxLength={80} autoFocus required /></label>
            <p className="bd-muted small">Your presentations stay private until you share them one by one. Guests on your calls never need a seat.</p>
            <button type="submit" className="bd-pill primary" disabled={busy || !name.trim()}>{busy ? <Loader2 className="bd-spin" size={15} /> : <UsersRound size={15} />} Start the team</button>
          </form>
        )}

        {team && (
          <>
            {TABS.length > 1 && (
              <div className="bd-modes bd-proftabs" role="tablist" aria-label="Team">
                {TABS.map(([id, label, Icon]) => <button type="button" key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setState({ busy: '', error: '' }); }}><Icon size={15} /> {label}</button>)}
              </div>
            )}

            {tab === 'people' && (
              <div className="tm-people">
                {people.slice(at * PAGE, at * PAGE + PAGE).map((p) => {
                  const editable = manage && !p.me && p.role !== 'owner' && (p.waiting || p.role !== 'admin' || team.role === 'owner');
                  return (
                    <div key={p.key} className="tm-person">
                      <Avatar photo={p.photo || null} name={p.waiting ? p.email : p.name} size={38} />
                      <span><strong>{p.waiting ? p.email : p.name}{p.me ? ' (you)' : ''}</strong><em>{p.waiting ? `Invited as ${ROLE[p.role].toLowerCase()}` : ROLE[p.role]}</em></span>
                      {editable && !p.waiting && <button type="button" className="bd-pill small" onClick={() => act('role', { userId: p.id, role: p.role === 'admin' ? 'member' : 'admin' }, p.key)} disabled={busy}>{p.role === 'admin' ? <UserRound size={14} /> : <Shield size={14} />} {p.role === 'admin' ? 'Make member' : 'Make admin'}</button>}
                      {editable && (
                        <button type="button" className={`bd-icon danger ${sure === p.key ? 'confirm' : ''}`} disabled={busy} title={sure === p.key ? 'Click again to confirm' : 'Remove'}
                          aria-label={`${sure === p.key ? 'Confirm: remove' : 'Remove'} ${p.waiting ? p.email : p.name}`} onClick={() => twice(p.key, () => act(p.waiting ? 'uninvite' : 'remove', p.waiting ? { id: p.id } : { userId: p.id }, p.key))}>
                          {state.busy === p.key ? <Loader2 className="bd-spin" size={15} /> : sure === p.key ? <Check size={15} /> : <Trash2 size={15} />}
                        </button>
                      )}
                    </div>
                  );
                })}
                <div className="sc-foot">
                  {team.role !== 'owner' ? <button type="button" className="bd-pill small ghost" disabled={busy} onClick={() => twice('leave', () => act('leave'))}><LogOut size={14} /> {sure === 'leave' ? 'Click again to leave' : 'Leave team'}</button> : <span />}
                  {pages > 1 && (
                    <span className="bd-invite-pager">
                      <button type="button" className="bd-icon" onClick={() => setPage(at - 1)} disabled={at <= 0} aria-label="Previous people"><ChevronLeft size={15} /></button>
                      <span className="bd-muted small">{at + 1} of {pages}</span>
                      <button type="button" className="bd-icon" onClick={() => setPage(at + 1)} disabled={at >= pages - 1} aria-label="More people"><ChevronRight size={15} /></button>
                    </span>
                  )}
                </div>
              </div>
            )}

            {tab === 'plan' && team.billing && <PlanPanel key={`${team.plan}-${team.seats}-${team.billing.status}`} team={team} members={members.length} onChanged={() => act('get')} />}

            {tab === 'invite' && (
              <>
              <form className="tm-form" noValidate onSubmit={(e) => { e.preventDefault(); invite(); }}>
                <label className="bd-proffield"><span>Email addresses</span><input className="bd-input" value={emails} onChange={(e) => { setEmails(e.target.value); setResults(null); }} placeholder="name@company.com, another@company.com" inputMode="email" autoComplete="off" autoFocus /></label>
                <div className="bd-modes sc-lengths" role="radiogroup" aria-label="Their role">
                  {['member', 'admin'].map((r) => <button type="button" key={r} role="radio" aria-checked={role === r} className={role === r ? 'on' : ''} onClick={() => setRole(r)}>{ROLE[r]}</button>)}
                </div>
                <p className="bd-muted small">{role === 'admin' ? 'Admins can also invite and remove people and change the team’s name and brand.' : 'Members share presentations and present the ones shared with them.'} {team.unlimited ? 'Your team has no seat limit.' : free > 0 ? `${free} free ${free === 1 ? 'seat' : 'seats'}.` : 'No free seats left.'}</p>
                {results?.length > 0 && <p className="tm-results" role="status">{results.map((r) => <span key={r.email}><Check size={14} /> {r.email}: {SENT[r.sent]}</span>)}</p>}
                <button type="submit" className="bd-pill primary" disabled={busy || free <= 0}>{busy ? <Loader2 className="bd-spin" size={15} /> : <Send size={15} />} Send invitations</button>
              </form>
              <TeamLink />
              </>
            )}

            {tab === 'settings' && (
              <div className="tm-form">
                <form className="tm-inline" onSubmit={(e) => { e.preventDefault(); act('rename', { name }); }}>
                  <label className="bd-proffield"><span>Team name</span><input className="bd-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required /></label>
                  <button type="submit" className="bd-pill" disabled={busy || !name.trim() || name.trim() === team.name}>Save</button>
                </form>
                <div className="tm-inline">
                  <span><strong>Team brand</strong><em>{team.brand?.website || (team.brand ? 'Shared with everyone' : 'Teammates without a brand of their own get this one')}</em></span>
                  <button type="button" className="bd-pill" disabled={busy} onClick={() => act('brand', { brand: team.brand ? null : cachedBrandKit() })}><Palette size={15} /> {team.brand ? 'Stop sharing' : 'Share my brand'}</button>
                </div>
                {team.role === 'owner' && (
                  <form className="tm-inline" onSubmit={(e) => { e.preventDefault(); act('delete', { name: typed }); }}>
                    <label className="bd-proffield"><span>Delete the team. Everyone keeps their own presentations.</span><input className="bd-input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={`Type ${team.name}`} autoComplete="off" /></label>
                    <button type="submit" className="bd-pill danger" disabled={busy || typed.trim() !== team.name}><Trash2 size={15} /> Delete</button>
                  </form>
                )}
              </div>
            )}
          </>
        )}
        {state.error && <p className="bd-error" role="alert">{state.error}</p>}
      </div>
    </div>,
    document.body,
  );
}
