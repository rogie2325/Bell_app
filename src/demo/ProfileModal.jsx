// "Your profile": the member's photo, name, title, company and links, plus
// sign out. One short panel per tab, so nothing scrolls. Name and photo are
// what guests see on the call's badge; company names the seller on the deck.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, CalendarCheck, Camera, Check, CreditCard, Globe, Link2, Loader2, LogOut, Plug, Trash2, UserRound, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { uploadAvatar } from './api';
import useKeyboardSafe from './useKeyboardSafe';
import ConnectionsPanel from './ConnectionsPanel';
import AccountPlan, { AiMeter } from './AccountPlan';

const initialsOf = (name, email) => {
  const src = (name || '').trim() || (email || '').split('@')[0] || '';
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
};

export function Avatar({ user, photo, name, size = 32, className = '' }) {
  const src = photo !== undefined ? photo : user?.photoURL;
  const label = initialsOf(name !== undefined ? name : user?.displayName, user?.email);
  return (
    <span className={`bd-avatar ${className}`.trim()} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} aria-hidden="true">
      {src ? <img src={src} alt="" /> : label}
    </span>
  );
}

const TABS = [
  { id: 'you', label: 'You', Icon: UserRound },
  { id: 'work', label: 'Company', Icon: Building2 },
  { id: 'links', label: 'Links', Icon: Link2 },
  { id: 'apps', label: 'Connections', Icon: Plug },
  { id: 'plan', label: 'Plan', Icon: CreditCard },
];

export default function ProfileModal({ onClose, onCalendar, start = 'you', paid = false }) {
  const { currentUser, updateAccount, logout } = useAuth();
  const [tab, setTab] = useState(start);
  const [draft, setDraft] = useState(() => ({
    displayName: currentUser?.displayName || '',
    photoURL: currentUser?.photoURL || '',
    title: currentUser?.title || '',
    company: currentUser?.company || '',
    website: currentUser?.links?.website || '',
    linkedin: currentUser?.links?.linkedin || '',
    booking: currentUser?.links?.booking || '',
  }));
  const [state, setState] = useState({ status: 'idle', error: '' });
  const fileRef = useRef(null);
  const sheetRef = useRef(null);
  useKeyboardSafe(sheetRef);
  const busy = state.status !== 'idle';

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key) => (e) => setDraft((d) => ({ ...d, [key]: e.target.value }));
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setState({ status: 'photo', error: '' });
    try {
      const url = await uploadAvatar(file);
      setDraft((d) => ({ ...d, photoURL: url }));
      setState({ status: 'idle', error: '' });
    } catch (err) { setState({ status: 'idle', error: err.message || 'That photo could not be uploaded' }); }
  };
  const save = async () => {
    if (!draft.displayName.trim()) { setTab('you'); setState({ status: 'idle', error: 'Add your name. Guests see it on the call.' }); return; }
    setState({ status: 'saving', error: '' });
    try {
      await updateAccount({
        displayName: draft.displayName, photoURL: draft.photoURL, company: draft.company, title: draft.title,
        links: { website: draft.website, linkedin: draft.linkedin, booking: draft.booking },
      });
      onClose();
    } catch (err) { setState({ status: 'idle', error: err.message || 'Your profile could not be saved' }); }
  };
  const signOut = async () => {
    setState({ status: 'leaving', error: '' });
    try { await logout(); } catch (err) { setState({ status: 'idle', error: err.message || 'Could not sign out' }); }
  };

  return createPortal(
    <div className="bd-modal-scrim bd-kbsafe" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={sheetRef} className="bd-modal bd-profile" role="dialog" aria-modal="true" aria-label="Profile and settings">
        <header>
          <Avatar user={currentUser} photo={draft.photoURL} name={draft.displayName} size={40} />
          <div>
            <strong>Profile and settings</strong>
            <span className="bd-muted small">{currentUser?.email}</span>
          </div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>

        <div className="bd-modes bd-proftabs" role="tablist" aria-label="Profile sections">
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>

        <div className="bd-profpanel" role="tabpanel">
          {tab === 'you' && (
            <>
              <div className="bd-profphoto">
                <Avatar user={currentUser} photo={draft.photoURL} name={draft.displayName} size={84} />
                <div className="bd-profphoto-actions">
                  <button type="button" className="bd-pill small" onClick={() => fileRef.current?.click()} disabled={busy}>
                    {state.status === 'photo' ? <Loader2 className="bd-spin" size={14} /> : <Camera size={14} />} {draft.photoURL ? 'Change photo' : 'Add a photo'}
                  </button>
                  {draft.photoURL && (
                    <button type="button" className="bd-icon bd-profphoto-remove" onClick={() => setDraft((d) => ({ ...d, photoURL: '' }))} disabled={busy} aria-label="Remove photo" title="Remove photo">
                      <Trash2 size={15} />
                    </button>
                  )}
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
                </div>
              </div>
              <label className="bd-proffield"><span>Name</span>
                <input className="bd-input" value={draft.displayName} onChange={set('displayName')} placeholder="Your name" maxLength={60} autoComplete="name" />
              </label>
              <label className="bd-proffield"><span>Title</span>
                <input className="bd-input" value={draft.title} onChange={set('title')} placeholder="Account executive" maxLength={80} autoComplete="organization-title" />
              </label>
            </>
          )}
          {tab === 'work' && (
            <>
              <label className="bd-proffield"><span>Company</span>
                <input className="bd-input" value={draft.company} onChange={set('company')} placeholder="Your company" maxLength={80} autoComplete="organization" />
              </label>
              <label className="bd-proffield"><span><Globe size={13} /> Website</span>
                <input className="bd-input" value={draft.website} onChange={set('website')} placeholder="yourcompany.com" inputMode="url" autoComplete="url" />
              </label>
              <p className="bd-muted small">Your company name appears on each deck beside the prospect's. Your logo and colors are set under Your brand.</p>
            </>
          )}
          {tab === 'links' && (
            <>
              <label className="bd-proffield"><span><Link2 size={13} /> LinkedIn</span>
                <input className="bd-input" value={draft.linkedin} onChange={set('linkedin')} placeholder="linkedin.com/in/you" inputMode="url" />
              </label>
              <label className="bd-proffield"><span><CalendarCheck size={13} /> Booking link</span>
                <input className="bd-input" value={draft.booking} onChange={set('booking')} placeholder="cal.com/you" inputMode="url" />
              </label>
              <p className="bd-muted small">Saved with your account. They are not shown to guests yet.</p>
            </>
          )}
          {tab === 'apps' && <ConnectionsPanel onCalendar={onCalendar} />}
          {tab === 'plan' && <AccountPlan paid={paid} />}
        </div>

        {state.error && <p className="bd-error">{state.error}</p>}
        <footer className="bd-proffoot">
          <button type="button" className="bd-pill" onClick={signOut} disabled={busy}>
            {state.status === 'leaving' ? <Loader2 className="bd-spin" size={15} /> : <LogOut size={15} />} Sign out
          </button>
          {tab === 'plan' && <AiMeter />}
          {/* connections and plans take effect on their own */}
          {!['apps', 'plan'].includes(tab) && (
            <button type="button" className="bd-pill primary" onClick={save} disabled={busy}>
              {state.status === 'saving' ? <Loader2 className="bd-spin" size={15} /> : <Check size={15} />} Save profile
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
