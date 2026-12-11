// The first thing in the guest link menu: type an address and the link is emailed
// from Bell, without leaving the call.
import React, { useRef, useState } from 'react';
import { Check, Loader2, Mail, Send } from 'lucide-react';
import { postJson } from './api';
import { isEmail, splitEmails } from './calendar';
import { inviteUrl, opener, shareMessage, subjectFor } from './guestLink';

export default function SendByEmail({ roomName, who, onSay }) {
  const [value, setValue] = useState('');
  const [state, setState] = useState({ busy: false, sent: '', error: '' });
  const input = useRef(null);

  const send = async (e) => {
    e.preventDefault();
    if (state.busy) return;
    const emails = splitEmails(value);
    const bad = emails.find((x) => !isEmail(x));
    if (!emails.length || bad) { setState({ busy: false, sent: '', error: bad ? `${bad} doesn’t look like an email address` : 'Type an email address' }); input.current?.focus(); return; }
    setState({ busy: true, sent: '', error: '' });
    try {
      await postJson('/api/send-link', { roomName, emails, title: who?.title || '', guest: who?.guest || '' });
      const sent = emails.length === 1 ? `Sent to ${emails[0]}` : `Sent to ${emails.length} people`;
      setValue('');
      setState({ busy: false, sent, error: '' });
      onSay?.(sent);
    } catch (err) {
      if (err.code === 'mail_off') {
        // Bell can't send yet: hand the message over to their own mail app, already addressed
        const url = await inviteUrl(roomName, who).catch(() => '');
        if (url) opener.app(`mailto:${emails.map(encodeURIComponent).join(',')}?subject=${encodeURIComponent(subjectFor(who))}&body=${encodeURIComponent(shareMessage(who, url))}`);
        setState({ busy: false, sent: '', error: url ? '' : err.message });
        return;
      }
      setState({ busy: false, sent: '', error: err.message });
    }
  };

  return (
    <form className="sl-mail" onSubmit={send} noValidate>
      <div className="sl-mail-row">
        <Mail size={16} aria-hidden="true" />
        <input ref={input} type="email" multiple inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck="false" maxLength={400} value={value}
          placeholder="Guest’s email" aria-label="Email the link to" aria-invalid={Boolean(state.error)}
          onChange={(e) => { setValue(e.target.value); if (state.sent || state.error) setState({ busy: false, sent: '', error: '' }); }} />
        <button type="submit" disabled={state.busy || !value.trim()} aria-label="Send the link">
          {state.busy ? <Loader2 size={16} className="sl-spin" /> : <Send size={15} />} <span>Send</span>
        </button>
      </div>
      {/* always one line, so the menu never changes size under the pointer */}
      {state.error ? <p className="no" role="alert" title={state.error}><span>{state.error}</span></p>
        : state.sent ? <p className="yes" title={state.sent}><Check size={14} strokeWidth={3} aria-hidden="true" /> <span>{state.sent}</span></p>
          : <p><span>Bell emails them the link. You stay here.</span></p>}
    </form>
  );
}
