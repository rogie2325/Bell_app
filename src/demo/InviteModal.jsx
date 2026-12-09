// "Invite people": the owner sends branded invitations by email and sees who
// has joined. Two short tabs, so nothing scrolls: Invite (addresses and an
// optional note) and Sent (five per page, with resend and revoke for the ones
// still pending). Sending goes through /api/invites.
import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, Clock, Loader2, MailPlus, RotateCw, Send, Trash2, UserCheck, X } from 'lucide-react';
import { postJson } from './api';
import { INVITE_ONLY } from '../inviteOnly';

const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/;
const PAGE = 5;
const SHOWN = 5; // address chips on screen; the rest are counted, so the box never grows past the panel
const split = (text) => text.split(/[\s,;]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
const day = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export default function InviteModal({ status, onClose }) {
  const [tab, setTab] = useState('invite');
  const [emails, setEmails] = useState([]);
  const [typing, setTyping] = useState('');
  const [note, setNote] = useState('');
  const [state, setState] = useState({ busy: '', error: '' });
  const [results, setResults] = useState(null);
  const [list, setList] = useState(null); // { invites, sentToday }
  const [page, setPage] = useState(0);
  const max = status?.limits?.perSend || 20;

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const load = useCallback(async () => {
    try { setList(await postJson('/api/invites', { action: 'list' })); }
    catch (e) { setState({ busy: '', error: e.message }); }
  }, []);
  useEffect(() => { if (status?.configured && tab === 'sent' && !list) load(); }, [status?.configured, tab, list, load]);

  const add = (text) => {
    const next = split(text).filter((e) => EMAIL_RE.test(e));
    if (next.length) setEmails((cur) => [...new Set([...cur, ...next])].slice(0, max));
    return next.length > 0;
  };
  const onType = (e) => {
    const v = e.target.value;
    // a comma, space or paste of several addresses turns them into chips
    if (/[\s,;]/.test(v)) { add(v); setTyping(split(v).filter((x) => !EMAIL_RE.test(x)).join(' ')); } else setTyping(v);
  };
  const onKeyDown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (add(typing)) setTyping(''); }
    if (e.key === 'Backspace' && !typing && emails.length) setEmails((cur) => cur.slice(0, -1));
  };

  const send = async () => {
    const all = [...new Set([...emails, ...split(typing).filter((e) => EMAIL_RE.test(e))])].slice(0, max);
    if (!all.length) { setState({ busy: '', error: 'Add at least one email address.' }); return; }
    setState({ busy: 'send', error: '' });
    try {
      const out = await postJson('/api/invites', { action: 'send', emails: all, note });
      setResults(out.results);
      setEmails(out.results.filter((r) => !r.ok).map((r) => r.email));
      setTyping('');
      setList(null);
      setState({ busy: '', error: '' });
    } catch (e) { setState({ busy: '', error: e.message }); }
  };
  const act = async (action, id) => {
    setState({ busy: `${action}:${id}`, error: '' });
    try {
      await postJson('/api/invites', { action, id });
      await load();
      setState({ busy: '', error: '' });
    } catch (e) { setState({ busy: '', error: e.message }); }
  };

  const invites = list?.invites || [];
  const pages = Math.max(1, Math.ceil(invites.length / PAGE));
  const shown = invites.slice(Math.min(page, pages - 1) * PAGE, Math.min(page, pages - 1) * PAGE + PAGE);
  const sentOk = results ? results.filter((r) => r.ok).length : 0;

  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bd-modal bd-invite" role="dialog" aria-modal="true" aria-label="Invite people">
        <header>
          <span className="bd-modal-icon"><MailPlus size={16} /></span>
          <div>
            <strong>Invite people</strong>
            <span className="bd-muted small">They get a Bell Live email with a personal link.{INVITE_ONLY ? ' Only invited people can join.' : ''}</span>
          </div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>

        {!status?.configured ? (
          <div className="bd-profpanel bd-invite-setup">
            <p><strong>Invitations aren't switched on yet.</strong> These have to be in place first:</p>
            <ol>
              <li>A mail provider connected in Supabase, so invitations can be sent.</li>
              <li>The Supabase service key added to the server's settings.</li>
              {INVITE_ONLY && <li>Public sign-up switched off in Supabase, so an invitation is the only way in.</li>}
            </ol>
          </div>
        ) : (
          <>
            <div className="bd-modes bd-proftabs" role="tablist" aria-label="Invitations">
              <button type="button" role="tab" aria-selected={tab === 'invite'} className={tab === 'invite' ? 'on' : ''} onClick={() => setTab('invite')}><Send size={15} /> Invite</button>
              <button type="button" role="tab" aria-selected={tab === 'sent'} className={tab === 'sent' ? 'on' : ''} onClick={() => setTab('sent')}><UserCheck size={15} /> Sent</button>
            </div>

            {tab === 'invite' && (
              <div className="bd-profpanel" role="tabpanel">
                <label className="bd-proffield"><span>Email addresses</span>
                  <span className="bd-invite-box">
                    {emails.slice(0, SHOWN).map((e) => (
                      <span key={e} className="bd-invite-chip">{e}
                        <button type="button" onClick={() => setEmails((cur) => cur.filter((x) => x !== e))} aria-label={`Remove ${e}`}><X size={12} /></button>
                      </span>
                    ))}
                    {emails.length > SHOWN && <span className="bd-invite-chip is-more">+{emails.length - SHOWN} more</span>}
                    <input value={typing} onChange={onType} onKeyDown={onKeyDown} onBlur={() => { if (add(typing)) setTyping(''); }}
                      placeholder={emails.length ? '' : 'name@company.com, another@company.com'} inputMode="email" autoComplete="off" disabled={emails.length >= max} />
                  </span>
                </label>
                <label className="bd-proffield"><span>A line from you (optional)</span>
                  <input className="bd-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} placeholder="Come try the demo tool I've been building." />
                </label>
                {results && (
                  <p className="bd-invite-result" role="status">
                    {sentOk > 0 && <span className="ok"><Check size={14} /> {sentOk} sent</span>}
                    {results.filter((r) => !r.ok).map((r) => <span key={r.email} className="no">{r.email}: {r.error}</span>)}
                  </p>
                )}
                <p className="bd-muted small">Up to {max} at a time, {status?.limits?.perDay} a day.</p>
              </div>
            )}

            {tab === 'sent' && (
              <div className="bd-profpanel" role="tabpanel">
                {!list && !state.error && <div className="bd-loading"><Loader2 className="bd-spin" size={20} /></div>}
                {list && !invites.length && <p className="bd-muted">No invitations yet. Send the first one from the Invite tab.</p>}
                {shown.map((inv) => (
                  <div key={inv.id} className="bd-invite-row">
                    <span className="bd-invite-who"><strong>{inv.email}</strong><span className="bd-muted small">Invited {day(inv.invitedAt)}</span></span>
                    <span className={`bd-invite-state${inv.joined ? ' is-in' : ''}`}>{inv.joined ? <><UserCheck size={13} /> Joined</> : <><Clock size={13} /> Pending</>}</span>
                    {!inv.joined && (
                      <>
                        <button type="button" className="bd-icon" onClick={() => act('resend', inv.id)} disabled={Boolean(state.busy)} aria-label={`Send the invitation to ${inv.email} again`} title="Send again">
                          {state.busy === `resend:${inv.id}` ? <Loader2 className="bd-spin" size={15} /> : <RotateCw size={15} />}
                        </button>
                        <button type="button" className="bd-icon" onClick={() => act('revoke', inv.id)} disabled={Boolean(state.busy)} aria-label={`Cancel the invitation to ${inv.email}`} title="Cancel invitation">
                          {state.busy === `revoke:${inv.id}` ? <Loader2 className="bd-spin" size={15} /> : <Trash2 size={15} />}
                        </button>
                      </>
                    )}
                  </div>
                ))}
                {pages > 1 && (
                  <div className="bd-invite-pager">
                    <button type="button" className="bd-icon" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page <= 0} aria-label="Newer invitations"><ChevronLeft size={15} /></button>
                    <span className="bd-muted small">{Math.min(page, pages - 1) + 1} of {pages}</span>
                    <button type="button" className="bd-icon" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Older invitations"><ChevronRight size={15} /></button>
                  </div>
                )}
              </div>
            )}

            {state.error && <p className="bd-error" role="alert">{state.error}</p>}
            {tab === 'invite' && (
              <button type="button" className="bd-pill primary" onClick={send} disabled={Boolean(state.busy)}>
                {state.busy === 'send' ? <Loader2 className="bd-spin" size={15} /> : <Send size={15} />} Send invitations
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
