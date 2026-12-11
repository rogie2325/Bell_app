// The guest link as a split pill: the main part copies the link (as it always
// has), the chevron opens a small glass menu that emails the link from Bell
// (SendByEmail), or hands a ready-made message to Messages, WhatsApp, Gmail,
// Telegram, Teams or the system share sheet.
// Used by the host panel and the waiting room; both share one invite per room.
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Copy, Link2, Loader2, MessageSquare, Share2, Users } from 'lucide-react';
import { siGmail, siTelegram, siWhatsapp } from 'simple-icons';
import { canShare, inviteUrl, isIOS, lead, opener, readyInvite, shareMessage, subjectFor } from './guestLink';
import { EASE, gsap, reduced, useGSAP } from './motion';
import SendByEmail from './SendByEmail';
import './share-link.css';

function Brand({ icon }) {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d={icon.path} fill={`#${icon.hex}`} /></svg>
  );
}

const enc = encodeURIComponent;

function platforms() {
  const list = [
    { id: 'sms', name: 'Messages', short: 'Messages', icon: <MessageSquare size={17} />, tone: 'sms', kind: 'app',
      href: (url, who) => `sms:${isIOS() ? '&' : '?'}body=${enc(shareMessage(who, url))}` },
    { id: 'whatsapp', name: 'WhatsApp', short: 'WhatsApp', icon: <Brand icon={siWhatsapp} />, kind: 'web',
      href: (url, who) => `https://wa.me/?text=${enc(shareMessage(who, url))}` },
    { id: 'gmail', name: 'Gmail', short: 'Gmail', icon: <Brand icon={siGmail} />, kind: 'web',
      href: (url, who) => `https://mail.google.com/mail/?view=cm&fs=1&su=${enc(subjectFor(who))}&body=${enc(shareMessage(who, url))}` },
    { id: 'telegram', name: 'Telegram', short: 'Telegram', icon: <Brand icon={siTelegram} />, kind: 'web',
      href: (url, who) => `https://t.me/share/url?url=${enc(url)}&text=${enc(lead(who))}` },
    { id: 'teams', name: 'Microsoft Teams', short: 'Teams', icon: <Users size={17} />, tone: 'teams', kind: 'web',
      href: (url, who) => `https://teams.microsoft.com/share?href=${enc(url)}&msgText=${enc(lead(who))}` },
  ];
  list.push(canShare()
    ? { id: 'more', name: 'More...', short: 'More', icon: <Share2 size={17} />, kind: 'share' }
    : { id: 'copytext', name: 'Copy message', short: 'Copy text', icon: <Copy size={17} />, kind: 'copy' });
  return list;
}

const LAST_KEY = 'bell-share-last';
const loadLast = () => { try { return window.localStorage.getItem(LAST_KEY) || ''; } catch { return ''; } };
const saveLast = (id) => { try { window.localStorage.setItem(LAST_KEY, id); } catch { /* storage blocked: forgotten after this visit */ } };

const GUTTER = 12;
const GAP = 8;
const clamp = (min, max, v) => (max < min ? min : Math.min(max, Math.max(min, v)));

// ---------- the pill ----------

export default function ShareLink({ roomName, who = null, title = '', variant = 'panel' }) {
  const wait = variant === 'wait';
  const rootRef = useRef(null);
  const mainRef = useRef(null);
  const chevRef = useRef(null);
  const menuRef = useRef(null);
  const timer = useRef(0);
  const sayTimer = useRef(0);
  const alive = useRef(true);
  const menuId = useId();
  const [link, setLink] = useState(''); // '' | busy | copied | text | <error message>
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [pos, setPos] = useState(null);
  const [active, setActive] = useState(0);
  const [busyId, setBusyId] = useState('');
  const [last, setLast] = useState(loadLast);
  const [say, setSay] = useState('');
  const pending = useRef(''); // last pick, applied to the order once the menu closes

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; clearTimeout(timer.current); clearTimeout(sayTimer.current); };
  }, []);

  const flash = (state) => {
    setLink(state);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { if (alive.current) setLink(''); }, 2000);
  };

  // a quiet "Opening WhatsApp" for screen readers, cleared so the next pick is read again
  const announce = (text) => {
    setSay(text);
    clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => { if (alive.current) setSay(''); }, 2500);
  };

  const copyLink = async () => {
    setLink('busy');
    try {
      const url = await inviteUrl(roomName, who);
      await navigator.clipboard.writeText(url);
      if (alive.current) flash('copied');
    } catch (e) {
      if (alive.current) setLink(e.message);
    }
  };

  // last used first
  const all = platforms();
  const items = last && all.some((p) => p.id === last) ? [all.find((p) => p.id === last), ...all.filter((p) => p.id !== last)] : all;

  const close = (refocus) => {
    setOpen(false);
    setPos(null);
    setCompact(false);
    setBusyId('');
    if (pending.current) { setLast(pending.current); pending.current = ''; }
    if (refocus) chevRef.current?.focus({ preventScroll: true });
  };

  const openMenu = (at = 0) => {
    if (link && !['busy', 'copied', 'text'].includes(link)) setLink('');
    inviteUrl(roomName, who).catch(() => {}); // warm the link so a pick opens at once
    setLast(loadLast()); // the other pill on the page may have been used since this one mounted
    setActive(at < 0 ? items.length - 1 : at);
    setCompact(false);
    setPos(null);
    setOpen(true);
  };

  // where the menu sits: below the pill when it fits, else above, else a compact grid
  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const anchor = rootRef.current;
    if (!menu || !anchor) return;
    const a = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const width = Math.round(compact ? Math.min(vw - GUTTER * 2, 340) : Math.min(vw - GUTTER * 2, 330));
    menu.style.width = `${width}px`;
    const h = menu.offsetHeight;
    const below = vh - a.bottom - GAP - GUTTER;
    const above = a.top - GAP - GUTTER;
    if (!compact && h > below && h > above) { setCompact(true); return; }
    const side = h <= below ? 'below' : h <= above ? 'above' : below >= above ? 'below' : 'above';
    const top = clamp(GUTTER, vh - GUTTER - h, side === 'below' ? a.bottom + GAP : a.top - GAP - h);
    const left = clamp(GUTTER, vw - GUTTER - width, compact ? a.left + a.width / 2 - width / 2 : a.right - width);
    const c = chevRef.current?.getBoundingClientRect();
    setPos({ top: Math.round(top), left: Math.round(left), width, side, ox: c ? Math.round(c.left + c.width / 2 - left) : width - 22 });
  }, [open, compact]);

  // once placed: focus the active row and scale in from the chevron
  const placed = Boolean(open && pos);
  useLayoutEffect(() => {
    if (!placed) return;
    const menu = menuRef.current;
    // the email box is ready to type in; on a phone it waits for a tap, so the keyboard doesn't jump up
    const typing = active === 0 && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    (typing ? menu?.querySelector('.sl-mail input') : menu?.querySelectorAll('[role="menuitem"]')[active])?.focus({ preventScroll: true });
    if (reduced() || !menu) return;
    // opacity, not autoAlpha: a hidden row would drop the focus it was just given
    gsap.fromTo(menu, { opacity: 0, scale: 0.94, y: pos.side === 'below' ? -6 : 6 },
      { opacity: 1, scale: 1, y: 0, duration: 0.22, ease: EASE.soft, transformOrigin: `${pos.ox}px ${pos.side === 'below' ? '0%' : '100%'}`, clearProps: 'transform,opacity' });
    gsap.fromTo(menu.querySelectorAll('[role="menuitem"]'), { opacity: 0, y: pos.side === 'below' ? -4 : 4 },
      { opacity: 1, y: 0, duration: 0.2, ease: EASE.soft, stagger: 0.018, delay: 0.03, clearProps: 'transform,opacity' });
    // the menu only animates when it is placed; active changes do not replay it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed]);

  // closes on an outside tap (dragging the panel starts with one), a resize, or a scroll behind it
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => {
      if (menuRef.current?.contains(e.target) || chevRef.current?.contains(e.target)) return;
      close(false);
    };
    const away = (e) => { if (!menuRef.current?.contains(e.target)) close(false); };
    // a phone's keyboard opening for the email box is a resize too
    const resize = () => { if (!menuRef.current?.querySelector('.sl-mail')?.contains(document.activeElement)) close(false); };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('scroll', away, true);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('scroll', away, true);
      window.removeEventListener('resize', resize);
    };
  }, [open]);

  // "Guest link copied": the check springs in
  const copied = link === 'copied' || link === 'text';
  useGSAP(() => {
    const icon = mainRef.current?.querySelector('svg');
    if (!copied || !icon || reduced()) return;
    gsap.fromTo(icon, { scale: 0.3, rotation: -25 }, { scale: 1, rotation: 0, duration: 0.55, ease: 'back.out(2.6)', clearProps: 'transform' });
  }, { dependencies: [copied], scope: rootRef, revertOnUpdate: true });

  const go = async (p, url) => {
    if (p.kind === 'copy') {
      await navigator.clipboard.writeText(shareMessage(who, url));
      flash('text');
      return;
    }
    if (p.kind === 'share') {
      await navigator.share({ title: title || subjectFor(who), text: lead(who), url });
      return;
    }
    const href = p.href(url, who);
    if (p.kind === 'web') opener.web(href);
    else opener.app(href);
    announce(`Opening ${p.name}`);
  };

  const pick = async (p) => {
    if (busyId) return;
    saveLast(p.id);
    pending.current = p.id;
    const url = readyInvite(roomName);
    if (url) {
      close(true);
      try { await go(p, url); } catch (e) { if (e?.name !== 'AbortError' && alive.current && p.kind === 'copy') setLink(e.message); }
      return;
    }
    // still loading: the row shows busy, then the pick opens. A tab opened now
    // (while the tap still counts) keeps popup blockers out of the way.
    setBusyId(p.id);
    const tab = p.kind === 'web' ? window.open('', '_blank') : null;
    if (tab) tab.opener = null;
    try {
      const ready = await inviteUrl(roomName, who);
      if (!alive.current) { tab?.close(); return; }
      if (tab) { tab.location.href = p.href(ready, who); announce(`Opening ${p.name}`); close(true); return; }
      if (p.kind === 'share') {
        try {
          await go(p, ready);
          close(true);
        } catch (e) {
          // the share sheet needs a fresh tap now that the link is ready: the row stays, ready for it
          if (e?.name === 'NotAllowedError') setBusyId('');
          else close(true);
        }
        return;
      }
      close(true);
      await go(p, ready);
    } catch (e) {
      tab?.close();
      if (!alive.current) return;
      close(true);
      setLink(e.message);
    }
  };

  const onMenuKey = (e) => {
    e.stopPropagation(); // the room's arrow keys and T must not fire under the menu
    const n = items.length;
    const cols = compact ? 4 : 1;
    let next = null;
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    // typing an address: only Down leaves the box, for the list under it
    if (e.target.closest?.('.sl-mail')) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(0); menuRef.current?.querySelector('[role="menuitem"]')?.focus({ preventScroll: true }); }
      return;
    }
    if (e.key === 'ArrowUp' && active < cols) { e.preventDefault(); menuRef.current?.querySelector('.sl-mail input')?.focus({ preventScroll: true }); return; }
    if (e.key === 'Tab') { e.preventDefault(); close(true); return; }
    if (e.key === 'ArrowDown') next = (active + cols) % n;
    else if (e.key === 'ArrowUp') next = (active - cols + n) % n;
    else if (e.key === 'ArrowRight' && compact) next = (active + 1) % n;
    else if (e.key === 'ArrowLeft' && compact) next = (active - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    menuRef.current?.querySelectorAll('[role="menuitem"]')[next]?.focus({ preventScroll: true });
  };

  const onChevKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) openMenu(e.key === 'ArrowUp' ? -1 : 0);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close(true);
    }
  };

  const busy = link === 'busy';
  const error = link && !['busy', 'copied', 'text'].includes(link) ? link : '';
  const label = link === 'copied' ? 'Guest link copied' : link === 'text' ? 'Message copied' : 'Copy guest link';
  const shortLabel = link === 'copied' ? 'Link copied' : link === 'text' ? 'Text copied' : 'Copy link';
  const mainIcon = wait && busy ? <Loader2 size={16} className="wr-spin" /> : copied ? <Check size={wait ? 16 : 15} /> : <Link2 size={wait ? 16 : 15} />;

  const menu = open && typeof document !== 'undefined' && createPortal(
    <div
      ref={menuRef} id={menuId} role="dialog" aria-label="Send the guest link" onKeyDown={onMenuKey}
      className={`sl-menu${compact ? ' compact' : ''}${pos ? ` ${pos.side}` : ''}`}
      style={pos ? { top: pos.top, left: pos.left, width: pos.width } : { top: 0, left: 0, visibility: 'hidden' }}
    >
      <SendByEmail roomName={roomName} who={who} onSay={announce} />
      <div className="sl-list" role="menu" aria-label="Or open it in an app">
      {items.map((p, i) => {
        const isLast = p.id === last;
        const isBusy = p.id === busyId;
        return (
          <button
            type="button" role="menuitem" key={p.id} tabIndex={i === active ? 0 : -1}
            className={`sl-item${isBusy ? ' busy' : ''}`} aria-busy={isBusy || undefined}
            aria-label={isLast ? `${p.name}, last used` : undefined}
            disabled={Boolean(busyId) && !isBusy}
            onClick={() => pick(p)} onFocus={() => setActive(i)}
          >
            <span className={`sl-mark${p.tone ? ` ${p.tone}` : ''}`}>{isBusy ? <Loader2 size={17} className="sl-spin" /> : p.icon}</span>
            <span className="sl-name">{compact ? p.short : p.name}</span>
            {isLast && <span className="sl-note">Last used</span>}
          </button>
        );
      })}
      </div>
    </div>,
    document.body,
  );

  return (
    <>
      <div className={`sl ${wait ? 'sl-wait' : 'sl-panel'}${open ? ' open' : ''}`} ref={rootRef}>
        {wait ? (
          <button type="button" ref={mainRef} className="wr-btn sl-main" onClick={copyLink} disabled={busy}>
            {mainIcon}{label}
          </button>
        ) : (
          <button type="button" ref={mainRef} className="dr-pill sl-main" onClick={copyLink} disabled={busy} title={label}>
            {mainIcon}{' '}
            <span className="dr-long">{label}</span>
            <span className="dr-short">{shortLabel}</span>
          </button>
        )}
        <span className="sl-div" aria-hidden="true" />
        <button
          type="button" ref={chevRef} className="sl-chev" onClick={() => (open ? close(true) : openMenu(0))} onKeyDown={onChevKey}
          aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? menuId : undefined}
          aria-label="Send the guest link" title="Send the link"
        >
          <ChevronDown size={wait ? 17 : 16} />
        </button>
        <span className="sl-sr" role="status" aria-live="polite">{say}</span>
      </div>
      {error && (wait
        ? <p className="wr-error sl-error" role="alert">{error}</p>
        : <p className="dr-error" title={error}>{error}</p>)}
      {menu}
    </>
  );
}
