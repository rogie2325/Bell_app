// Bell Live room: a focused meeting for live sales demos. Camera, mic, screen
// share, animated slides the host drives (same Remotion compositions as the
// studio), and a private AI assistant.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { INVITE_ONLY } from '../inviteOnly';
import {
  LiveKitRoom, RoomAudioRenderer, VideoTrack, isTrackReference, useConnectionState, useDataChannel,
  useIsSpeaking, useLocalParticipant, useParticipants, useRoomContext, useTracks,
} from '@livekit/components-react';
import { ConnectionState, RoomEvent, Track } from 'livekit-client';
import {
  ArrowRight,
  Pin, UserRoundCheck,
  AudioLines, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Link2, Loader2, MessagesSquare, Mic, MicOff,
  MonitorUp, PanelBottomClose, PanelRightClose, PanelRightOpen, PhoneOff, Presentation, Send, Sparkles, User, Video, VideoOff,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSpeechCues } from '../presentation/useSpeechCues';
import { getDeck, postJson } from './api';
import { SlidePlayer } from '../slides/SlidePlayer';
import { calendarStatus, isEmail, scheduleCall, zoneName } from './calendar';
import { compHeightFor } from '../slides/layout';
import { cleanMode } from '../presentation/modes';
import { cleanLook } from '../presentation/look';
import { usePagePreload } from '../slides/usePagePreload';
import { VARIANTS, cleanExtra } from '../presentation/variants';
import { useFirstRun } from './firstRun';
import { cleanIcon } from '../presentation/iconSet';
import { themeVars } from '../presentation/theme';
import CollabBadge from './CollabBadge';
import LiveLayer from './LiveLayer';
import LaunchSweep from './LaunchSweep';
import LaunchButton from './LaunchButton';
import WaitingRoom from './WaitingRoom';
import RecordButton, { RecordingNotice, RecordingSign } from './RecordButton';
import { stopRecording, useRecorder } from './recorder';
import ShareLink from './ShareLink';
import BellLogo from './BellLogo';
import ThemeToggle from './ThemeToggle';
import { warmLogo } from './brandKit';
import { holdReload } from './version';
import { DUR, EASE, gsap, magnetic, reduced, useGSAP } from './motion';
import { loadPos, savePos, settlePip, usePanelDrag, usePipDrag } from './drag';
import './demo.css';
import './motion-room.css';

const TOPIC = 'present';
const KINDS = ['title', 'stat', 'flow', 'bars', 'orbit', 'cta'];
const isMember = (p) => p?.attributes?.role === 'member';

// ---------- deck sync helpers ----------
const MAX_PAGES = 40;

const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

// What guests receive: no presenter notes or voice phrases.
function sanitizeDeck(raw) {
  const cues = (Array.isArray(raw?.cues) ? raw.cues : []).slice(0, MAX_PAGES).map((c, i) => {
    const cue = { id: s(c.id, 24) || `c${i}`, kind: KINDS.includes(c.kind) ? c.kind : 'title', eyebrow: s(c.eyebrow, 40), title: s(c.title, 90), body: s(c.body, 240), icon: cleanIcon(c.icon) };
    if (c.stat && Number.isFinite(c.stat.value)) cue.stat = { value: c.stat.value, prefix: s(c.stat.prefix, 4), suffix: s(c.stat.suffix, 6), label: s(c.stat.label, 80) };
    if (Array.isArray(c.steps)) cue.steps = c.steps.slice(0, 6).map((x) => s(x, 28));
    if (Array.isArray(c.stepIcons)) cue.stepIcons = c.stepIcons.slice(0, 6).map(cleanIcon);
    if (Array.isArray(c.chips)) cue.chips = c.chips.slice(0, 8).map((x) => s(x, 20));
    if (Array.isArray(c.chipIcons)) cue.chipIcons = c.chipIcons.slice(0, 8).map(cleanIcon);
    if (Array.isArray(c.items)) cue.items = c.items.slice(0, 6).map((b) => ({ label: s(b?.label, 20), value: Number(b?.value) || 0, display: s(b?.display, 12), accent: Boolean(b?.accent), badge: s(b?.badge, 24) }));
    if (s(c.button, 40)) cue.button = s(c.button, 40);
    const look = cleanLook(c.look);
    if (look) cue.look = look;
    if ((VARIANTS[cue.kind] || []).some((v) => v.id === c.variant && v.id !== 'default')) cue.variant = c.variant;
    const extra = cleanExtra(c.extra);
    if (extra) cue.extra = extra;
    return cue;
  });
  const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  const t = raw?.theme;
  const theme = t && hex(t.primary) ? { primary: hex(t.primary), accent: hex(t.accent) || hex(t.primary), secondary: hex(t.secondary) || hex(t.primary) } : null;
  const https = (v) => (typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v) ? v.slice(0, 500) : null);
  const c = raw?.collab;
  const collab = c && s(c.presenterName, 60) && s(c.prospectName, 80)
    ? { presenterName: s(c.presenterName, 60), prospectName: s(c.prospectName, 80), presenterPhoto: https(c.presenterPhoto), prospectLogo: https(c.prospectLogo), sellerName: s(c.sellerName, 40), sellerLogo: https(c.sellerLogo) }
    : null;
  return { title: s(raw?.title, 120), cal: raw?.cal === true, cues, theme, collab, mode: cleanMode(raw?.mode) || 'analytics' };
}

// A long deck is too big for one message (about 15 KB is the safe limit), so it
// goes in numbered parts and the guest puts it back together.
const PART = 9000;
function toParts(obj) {
  const json = JSON.stringify(obj);
  if (json.length < PART) return [obj];
  const id = Math.random().toString(36).slice(2, 9);
  const n = Math.ceil(json.length / PART);
  return Array.from({ length: n }, (_, i) => ({ type: 'PART', id, i, n, s: json.slice(i * PART, (i + 1) * PART) }));
}
function joinPart(store, p) {
  if (typeof p.id !== 'string' || !Number.isInteger(p.i) || !Number.isInteger(p.n) || p.n < 1 || p.n > 60 || p.i < 0 || p.i >= p.n || typeof p.s !== 'string') return null;
  if (store.id !== p.id) { store.id = p.id; store.parts = []; }
  store.parts[p.i] = p.s;
  if (Array.from({ length: p.n }, (_, i) => store.parts[i]).some((x) => x === undefined)) return null;
  const whole = store.parts.join('');
  store.id = null;
  return JSON.parse(whole);
}

const encode = (obj) => new TextEncoder().encode(JSON.stringify(obj));

const photoOf = (p) => {
  try { return JSON.parse(p?.metadata || '{}').photoURL || null; } catch { return null; }
};
const initialsOf = (name = '') => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';

// ---------- motion ----------

// Magnetic lean plus a soft press for a primary pill (pair it with the
// dr-magnetic class). Call inside useGSAP and return the cleanup it gives back.
function magneticPress(el, contextSafe, strength = 0.14) {
  if (!el || reduced()) return () => {};
  const unMagnet = strength ? magnetic(el, strength) : () => {};
  const down = contextSafe(() => gsap.to(el, { scale: 0.97, duration: 0.14, ease: EASE.soft, overwrite: 'auto' }));
  const up = contextSafe(() => gsap.to(el, { scale: 1, duration: 0.45, ease: EASE.spring, overwrite: 'auto' }));
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointerleave', up);
  return () => {
    unMagnet();
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointerleave', up);
  };
}

// True only when `key` differs from the last run, so effects keyed to a value
// animate real changes and never the first mount (StrictMode safe).
function changed(ref, key) {
  if (ref.current === key) return false;
  ref.current = key;
  return true;
}

// ---------- small visual pieces ----------

// Kazi crew-meeting spectrum: animated bars while speaking.
function AudioSpectrum({ active, color = '#a78bfa', bars = 9 }) {
  return (
    <div className={`dr-spectrum ${active ? 'on' : ''}`} style={{ '--c': color }}>
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} style={{ animationName: `drWave${i % 5}`, animationDelay: `${i % 2 === 0 ? i * 0.12 : i * 0.08}s` }} />
      ))}
    </div>
  );
}

// Live bars driven by the presenter's real audio level.
function LiveSpectrum({ participant }) {
  const ref = useRef(null);
  useEffect(() => {
    let raf;
    const shape = [0.55, 0.85, 1, 0.8, 0.6];
    const tick = (t) => {
      const lvl = participant?.isMicrophoneEnabled ? Math.min(1, (participant?.audioLevel || 0) * 3.2) : 0;
      ref.current?.childNodes.forEach((el, i) => {
        const wobble = 0.65 + 0.35 * Math.sin(t / 110 + i * 1.7);
        el.style.transform = `scaleY(${0.35 + lvl * 0.65 * shape[i] * wobble})`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [participant]);
  return <span className="dr-live-spectrum" ref={ref}>{[0, 1, 2, 3, 4].map((i) => <span key={i} />)}</span>;
}

function PresentingBadge({ participant }) {
  const ref = useRef(null);
  // springs in from its left edge when the presenter starts
  useGSAP(() => {
    if (reduced()) return;
    gsap.fromTo(ref.current, { autoAlpha: 0, scale: 0.7, y: -4 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.55, ease: EASE.spring, transformOrigin: '0% 50%', clearProps: 'transform,opacity,visibility' });
  }, { scope: ref });
  return (
    <div className="dr-presenting" ref={ref}>
      <span className="dr-presenting-dot" />
      <span className="dr-presenting-label">Presenting</span>
      <LiveSpectrum participant={participant} />
    </div>
  );
}

// Kazi crew-meeting avatar: round, soft gradient, ripple rings while speaking.
function CrewAvatar({ participant, speaking, size }) {
  const photo = photoOf(participant);
  const host = isMember(participant);
  const color = host ? '#a78bfa' : '#34d399';
  return (
    <div className={`dr-avatar ${host ? 'host' : 'guest'} ${speaking ? 'talking' : ''}`} style={{ width: size, height: size, '--c': color }}>
      {speaking && <><span className="dr-ring" /><span className="dr-ring d2" /><span className="dr-ring d3" /></>}
      {photo ? <img src={photo} alt="" /> : participant?.name ? <span className="dr-initials" style={{ fontSize: size * 0.34 }}>{initialsOf(participant.name)}</span> : <User size={size * 0.45} />}
    </div>
  );
}

function Tile({ trackRef, rect, compact, presenting, hidden, spotlight, named }) {
  const pip = Boolean(rect.pip);
  const p = trackRef.participant;
  const speaking = useIsSpeaking(p);
  const muted = !p.isMicrophoneEnabled;
  const hasVideo = isTrackReference(trackRef) && trackRef.publication && !trackRef.publication.isMuted;
  const host = isMember(p);
  // short tiles lay out in a row (avatar beside the name) so nothing sits under the badges
  const small = !compact && rect.h < 260;
  const avatarSize = small ? Math.max(40, Math.min(84, rect.h * 0.38)) : Math.max(36, Math.min(128, Math.min(rect.w, rect.h) * (compact ? 0.45 : 0.34)));

  // The tile itself is placed by the layout (CSS transform), so only its inside
  // moves: video fades up, or the camera-off face springs in with its name below.
  const tileRef = useRef(null);
  useGSAP(() => {
    if (reduced()) return;
    const q = gsap.utils.selector(tileRef);
    if (hasVideo) {
      gsap.fromTo(q('video'), { autoAlpha: 0 }, { autoAlpha: 1, duration: DUR.md, ease: 'power2.out', clearProps: 'opacity,visibility' });
      return;
    }
    const tl = gsap.timeline();
    tl.fromTo(q('.dr-off-avatar > img, .dr-off-avatar > span:not(.dr-off-ping), .dr-off-avatar > svg'),
      { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.55, ease: EASE.spring, clearProps: 'transform,opacity,visibility' });
    tl.fromTo(q('.dr-off-name, .dr-off-label'),
      { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.06, clearProps: 'transform,opacity,visibility' }, 0.08);
  }, { dependencies: [hasVideo], scope: tileRef, revertOnUpdate: true });

  return (
    <div
      ref={tileRef}
      className={`dr-tile ${host ? 'host' : 'guest'} ${speaking ? 'speaking' : ''} ${compact ? 'compact' : ''} ${small ? 'small' : ''} ${presenting ? 'presenting' : ''} ${spotlight ? 'spotlight' : ''} ${pip ? 'pip' : ''}`}
      style={{ transform: `translate(${rect.x}px, ${rect.y}px)`, width: rect.w, height: rect.h, opacity: hidden ? 0 : 1, pointerEvents: hidden ? 'none' : undefined }}
    >
      {hasVideo ? (
        <VideoTrack trackRef={trackRef} className={p.isLocal ? 'mirror' : ''} />
      ) : (
        // camera off, like the original Bell: dark card, photo or initials with a pulsing ring, name, "Camera off"
        <div className="dr-off">
          <div className={`dr-off-avatar ${speaking && !muted ? 'talking' : ''}`} style={{ width: avatarSize, height: avatarSize }}>
            <span className="dr-off-ping" />
            {photoOf(p) ? <img src={photoOf(p)} alt="" /> : p.name ? <span style={{ fontSize: avatarSize * 0.36 }}>{initialsOf(p.name)}</span> : <User size={avatarSize * 0.45} />}
          </div>
          {!compact && !small && (
            <>
              <strong className="dr-off-name">{p.name || 'Guest'}</strong>
              <span className="dr-off-label"><VideoOff size={14} /> Camera off</span>
            </>
          )}
        </div>
      )}
      {presenting && <PresentingBadge participant={p} />}
      <span className="dr-name">
        {!hasVideo && photoOf(p) && <img src={photoOf(p)} alt="" />}
        {/* small floating tiles show muted inside the name pill, first, so a long name cannot push it out */}
        {muted && pip && <MicOff size={10} className="dr-name-mic off" aria-label="Muted" />}
        <span className="dr-name-text">{p.isLocal && !named ? 'You' : p.name || 'Guest'}</span>
        {!muted && <Mic size={11} className="dr-name-mic" />}
      </span>
      {muted && <span className="dr-muted"><MicOff size={12} /></span>}
    </div>
  );
}

// ---------- layout ----------

function useSize(ref) {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

// Measures an element's width (the dock changes size with the buttons it shows).
function useWidth(ref, fallback) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setWidth(el.offsetWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width || fallback;
}

// The automatic spotlight switch, remembered on this device.
const FOLLOW_KEY = 'bell-auto-spotlight';
const readFollow = () => { try { const v = localStorage.getItem(FOLLOW_KEY); return v === 'on' ? true : v === 'off' ? false : null; } catch { return null; } };
const firstSeenRemote = (ids, me) => ids.find((id) => id !== me) || null;

// Every tile gets an absolute rect; CSS transitions make speaker changes glide.
// In stage mode the spotlight tile sits bottom left and everyone else in the
// bottom-right corner (filling right to left, stacking upward), with the dock
// between them. When the window is too narrow for a tile beside the dock, the
// tiles lift above the dock instead of sliding under it.
const DOCK_H = 54;
// saved spots on this device (see drag.js)
const PIP_KEYS = { talk: 'bell-room-pip-talk', present: 'bell-room-pip-present' };
const PANEL_DRAGS = [
  { sel: '.dr-panel', handle: '.dr-grab, .dr-panel-head', key: 'bell-room-panel-pos' },
  { sel: '.wr', handle: '.wr-grab, .wr-head', key: 'bell-room-wait-pos' },
  { sel: '.dr-next-card', handle: '.dr-grab', key: 'bell-room-next-pos' },
];
const DOCK_BOTTOM = 20;
function computeLayout({ w, h, featuredId, sideIds, stageMode, inset, dockW }) {
  const rects = {};
  const narrow = w < 760 || h < 520; // phones, in either orientation, get the small tiles
  const top = 76;
  const margin = 20;
  const gap = 12;
  const usableW = w - inset;
  const dockTop = h - DOCK_BOTTOM - DOCK_H;
  const beside = usableW / 2 - dockW / 2 - margin - gap; // free width on each side of the dock
  const colW = narrow ? 76 : 196;
  const colH = narrow ? 76 : Math.round(colW * 0.62);
  const lifted = narrow || beside < colW + 4;
  const baseline = lifted ? dockTop - gap : h - margin;

  // spotlight tile (stage mode)
  let fw = 0;
  let fh = 0;
  if (featuredId && stageMode) {
    const want = narrow ? Math.min(180, usableW * 0.42, (h * 0.24) / 0.62) : Math.min(320, Math.max(220, usableW * 0.2));
    fw = lifted ? want : Math.min(want, beside);
    fh = Math.round(fw * 0.62);
    rects[featuredId] = { x: margin, y: baseline - fh, w: fw, h: fh, compact: false };
  }

  // everyone else: bottom-right corner
  const room = lifted ? usableW - margin * 2 - (fw ? fw + gap : 0) : beside;
  const perRow = Math.max(1, Math.floor((room + gap) / (colW + gap)));
  // stack at most three rows, and never so many that the slide or main tile is squeezed out
  const keepClear = Math.max(top + 200, h * 0.45);
  const maxRows = narrow ? 1 : Math.max(1, Math.min(3, Math.floor((baseline - keepClear + gap) / (colH + gap))));
  sideIds.forEach((id, i) => {
    const row = Math.floor(i / perRow);
    const r = Math.min(row, maxRows - 1);
    rects[id] = { x: usableW - margin - colW - (i % perRow) * (colW + gap), y: baseline - colH - r * (colH + gap), w: colW, h: colH, hidden: row >= maxRows, compact: true };
  });
  const rows = sideIds.length ? Math.min(maxRows, Math.ceil(sideIds.length / perRow)) : 0;
  const sideTop = rows ? baseline - rows * colH - (rows - 1) * gap : h;
  // top edge of everything along the bottom (tiles and dock): slides stay above it
  const bandTop = Math.min(dockTop, sideTop, fh ? baseline - fh : h);

  if (featuredId && !stageMode) {
    const areaW = usableW - margin * 2;
    const areaH = Math.max(120, Math.min(sideTop, dockTop) - gap - top);
    let bw = Math.min(areaW, 1180);
    let bh = bw * 0.5625;
    if (bh > areaH) { bh = areaH; bw = bh / 0.5625; }
    rects[featuredId] = { x: margin + (areaW - bw) / 2, y: top + (areaH - bh) / 2, w: bw, h: bh, compact: false };
  }
  return { rects, sideTop, bandTop };
}

// Phones (and short landscape phones) get the compact sheet, matching demo.css.
const isPhoneView = (w, h) => w <= 900 || (h <= 500 && w <= 1024 && w > h);
// Where the live slide ends on screen: SlidePlayer fits the composition to the stage.
function slideBottomFor(w, h) {
  const H = compHeightFor(w, h);
  const scale = Math.min(w / 1920, h / H);
  return Math.round((h + H * scale) / 2);
}

// Phone layout: camera tiles float as one small group the person can drag.
// Talking: a remote speaker keeps the main view and you (plus anyone else)
// float as a short column; alone, your own tile floats instead of filling the
// screen. Presenting: the tiles sit in a row in the strip between the slide's
// bottom edge and the dock, sized to the strip so they never cover the slide.
// `spot` is the saved { side, f } for this mode, or null for the default spot.
const PIP_MIN_H = 72; // smallest tile height that still reads as a face
function phoneLayout({ w, h, featuredId, sideIds, stageMode, presenting, spot, dockW }) {
  const rects = {};
  const m = 12;
  const gap = 8;
  const dockTop = h - DOCK_BOTTOM - DOCK_H;
  const safe = { top: 72, bottom: dockTop - m, left: m, right: w - m };
  // portrait phones film portrait, so the tiles are 3:4; landscape turns them 4:3
  const base = w > h ? { w: 144, h: 108 } : { w: 108, h: 144 };
  const ratio = base.w / base.h;
  const main = !stageMode && sideIds.length ? featuredId : null;
  const members = (main ? sideIds : [featuredId, ...sideIds]).filter(Boolean);

  let th = base.h;
  let row = false;
  let strip = null;
  if (presenting) {
    row = true;
    const top = slideBottomFor(w, h);
    strip = { top, bottom: dockTop };
    th = Math.max(PIP_MIN_H, Math.min(base.h, strip.bottom - strip.top - m * 2));
  }
  th = Math.round(th);
  const tw = Math.round(th * ratio);
  // landscape phones leave room beside the dock: the tiles may sit down there too
  const besideRoom = (w - dockW) / 2 - m - gap;
  if (!row && besideRoom >= tw) safe.bottom = h - DOCK_BOTTOM;
  const fit = row
    ? Math.max(1, Math.floor((safe.right - safe.left + gap) / (tw + gap)))
    : Math.max(1, Math.min(3, Math.floor((safe.bottom - safe.top + gap) / (th + gap))));
  const shown = Math.min(members.length, fit);
  const gw = row ? shown * tw + Math.max(0, shown - 1) * gap : tw;
  const gh = row ? th : shown * th + Math.max(0, shown - 1) * gap;

  // the default spot: bottom right above the dock while talking; in the strip
  // under the slide while presenting (or its bottom-left corner when the strip is short)
  let x;
  let y;
  if (row) {
    x = safe.left;
    const room = strip.bottom - strip.top;
    if (room - m * 2 >= th) y = strip.top + (room - th) / 2;
    else {
      // too short: the smallest tiles dock to the corner, beside the dock when it leaves room,
      // otherwise flush with the strip's bottom edge so as little of the slide as possible is covered
      if (besideRoom >= gw) y = h - DOCK_BOTTOM - th;
      else {
        y = strip.bottom - th;
        safe.bottom = Math.max(safe.bottom, strip.bottom); // so the first drag does not jump up
      }
    }
  } else {
    x = safe.right - gw;
    y = safe.bottom - gh;
  }
  const home = { x, y };
  if (spot && (spot.side === 'left' || spot.side === 'right')) {
    x = spot.side === 'left' ? safe.left : safe.right - gw;
    const span = Math.max(0, safe.bottom - gh - safe.top);
    y = safe.top + Math.min(1, Math.max(0, Number(spot.f) || 0)) * span;
  }
  x = Math.round(x);
  y = Math.round(y);

  members.forEach((id, i) => {
    const k = Math.min(i, shown - 1);
    rects[id] = {
      x: row ? x + k * (tw + gap) : x,
      y: row ? y : y + k * (th + gap),
      w: tw, h: th, compact: true, pip: true, hidden: i >= shown,
    };
  });

  if (main) {
    // the remote speaker fills the free area at 16:9, as on wider screens
    const top = 76;
    const areaW = w - m * 2;
    const areaH = Math.max(120, dockTop - gap - top);
    let bw = Math.min(areaW, 1180);
    let bh = bw * 0.5625;
    if (bh > areaH) { bh = areaH; bw = bh / 0.5625; }
    rects[main] = { x: m + (areaW - bw) / 2, y: top + (areaH - bh) / 2, w: bw, h: bh, compact: false };
  }

  // What the slide and the waiting room keep clear of: the tiles' default spot,
  // so a drag never reflows the slide. A group dragged to the top half stops reserving the bottom.
  const lowGroup = y + gh / 2 > h / 2;
  const sideTop = presenting ? home.y : h;
  const bandTop = presenting ? Math.min(dockTop, home.y) : Math.min(dockTop, lowGroup ? y : dockTop);
  return {
    rects, sideTop, bandTop,
    pip: members.length ? { x, y, w: gw, h: gh, safe, mode: presenting ? 'present' : 'talk', topGroup: lowGroup ? null : { y, h: gh } } : null,
  };
}

// ---------- host panel ----------

// The panel's rows. On phones the cue title row, the Voice cues and guest link
// pair, and the Assistant's listen row are flex rows; on wider screens those
// wrappers use display: contents, so their children animate as the rows.
const PANEL_ROWS = '.dr-panel-body > :not(.dr-cue-head, .dr-tools, .dr-listen-row), .dr-cue-head > *, .dr-tools > *, .dr-listen-row > *';
// phones and short landscape phones get the compact sheet (matches demo.css)
const SHEET_QUERY = '(max-width: 900px), (max-height: 500px) and (max-width: 1024px) and (orientation: landscape)';

export function HostPanel({ tab, setTab, deck, state, setState, next, prev, onClose, autoAdvance, setAutoAdvance, listen, setListen, speech, roomName, shareWho, assistant, follow, toggleFollow }) {
  const cue = deck.cues[state.index];
  const panelRef = useRef(null);
  const presentRef = useRef(null);
  const notesRef = useRef(null);
  const q = gsap.utils.selector(panelRef);
  const cueKey = `${state.index}-${state.mode}`;
  const notesText = state.mode === 'talk' ? 'Guests see the normal call. Press Present or the right arrow to start.' : cue?.notes || 'No notes for this cue.';

  // On phones the notes clamp to three lines. "More" opens them in place (the less
  // important rows step aside instead of the sheet scrolling); a new cue closes them.
  const [notesOpenRaw, setNotesOpen] = useState(false);
  const [notesCue, setNotesCue] = useState(cueKey);
  if (notesCue !== cueKey) {
    setNotesCue(cueKey);
    setNotesOpen(false);
  }
  const notesOpen = tab === 'cues' && notesOpenRaw;
  const [notesLong, setNotesLong] = useState(false);
  useLayoutEffect(() => {
    const el = notesRef.current;
    if (!el || notesOpen) return undefined;
    const check = () => setNotesLong(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [notesText, notesOpen, tab]);

  // panel glides in from the right (rises from below on narrow screens), then its contents settle
  useGSAP(() => {
    if (reduced()) return;
    const narrow = window.matchMedia?.(SHEET_QUERY).matches;
    const tl = gsap.timeline();
    tl.fromTo(panelRef.current, { autoAlpha: 0, x: narrow ? 0 : 28, y: narrow ? 24 : 0 }, { autoAlpha: 1, x: 0, y: 0, duration: DUR.md, ease: EASE.out, clearProps: 'transform,opacity,visibility' });
    tl.fromTo(q('.dr-tabs button, .dr-panel-head > .dr-icon'), { autoAlpha: 0, scale: 0.85 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: EASE.spring, stagger: 0.05, clearProps: 'transform,opacity,visibility' }, 0.08);
    tl.fromTo(q(PANEL_ROWS), { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.035, clearProps: 'transform,opacity,visibility' }, 0.12);
  }, { scope: panelRef });

  // switching tabs: the active tab springs, the new contents rise in
  const lastTab = useRef(tab);
  useGSAP(() => {
    if (!changed(lastTab, tab) || reduced()) return;
    gsap.fromTo(q('.dr-tabs button.on'), { scale: 0.92 }, { scale: 1, duration: 0.45, ease: EASE.spring, clearProps: 'transform' });
    gsap.fromTo(q(PANEL_ROWS), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: EASE.out, stagger: 0.03, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [tab], scope: panelRef, revertOnUpdate: true });

  // a new cue: its title and notes crossfade up, the active pill in the strip pops
  const lastCue = useRef(cueKey);
  useGSAP(() => {
    if (!changed(lastCue, cueKey) || reduced() || tab !== 'cues') return;
    gsap.fromTo(q('.dr-cue-head > .dr-tag, .dr-cue-head > h3, .dr-notes-wrap > .dr-notes, .dr-up-next'),
      { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.04, clearProps: 'transform,opacity,visibility' });
    gsap.fromTo(q('.dr-cue-strip button.active, .dr-cue-strip button.current'),
      { scale: 0.78 }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)', clearProps: 'transform' });
  }, { dependencies: [cueKey], scope: panelRef, revertOnUpdate: true });

  // speech status drops in when voice cues or call following switch on
  const speechKey = `${autoAdvance}-${listen}`;
  const lastSpeech = useRef({ autoAdvance, listen });
  useGSAP(() => {
    const before = lastSpeech.current;
    lastSpeech.current = { autoAdvance, listen };
    const turnedOn = (tab === 'cues' && autoAdvance && !before.autoAdvance) || (tab === 'assistant' && listen && !before.listen);
    if (!turnedOn || reduced()) return;
    gsap.fromTo(q('.dr-speech'), { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: DUR.sm + 0.1, ease: EASE.soft, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [speechKey], scope: panelRef, revertOnUpdate: true });

  // More or Less on the notes: the notes settle into their new size
  const lastNotes = useRef(notesOpen);
  useGSAP(() => {
    if (!changed(lastNotes, notesOpen) || reduced()) return;
    gsap.fromTo(q('.dr-notes-wrap > .dr-notes'), { autoAlpha: 0.4, y: 4 }, { autoAlpha: 1, y: 0, duration: DUR.sm + 0.1, ease: EASE.soft, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [notesOpen], scope: panelRef, revertOnUpdate: true });

  // the Present pill is magnetic
  useGSAP((_, contextSafe) => {
    if (tab !== 'cues') return undefined;
    return magneticPress(presentRef.current, contextSafe, 0.12);
  }, { dependencies: [tab], scope: panelRef, revertOnUpdate: true });

  return (
    <aside className={`dr-panel${tab === 'assistant' ? ' is-chat' : ''}`} ref={panelRef}>
      {/* phones: drag the sheet by this pill (or the bare header); double tap puts it back */}
      <div className="dr-grab" aria-hidden="true" title="Drag to move, double tap to reset"><span /></div>
      <div className="dr-panel-head">
        <div className="dr-tabs">
          <button type="button" className={tab === 'cues' ? 'on' : ''} onClick={() => setTab('cues')}><Presentation size={15} /> Cues</button>
          <button type="button" className={tab === 'assistant' ? 'on' : ''} onClick={() => setTab('assistant')}><Sparkles size={15} /> Assistant</button>
        </div>
        <button type="button" className="dr-icon" onClick={onClose} aria-label="Hide panel">
          <PanelRightClose size={17} className="dr-ic-wide" /><PanelBottomClose size={17} className="dr-ic-narrow" />
        </button>
      </div>

      {tab === 'cues' ? (
        <div className={`dr-panel-body dr-cues-body${notesOpen ? ' notes-open' : ''}`}>
          <div className="dr-cue-head">
            <span className="dr-tag">Cue {state.index + 1} of {deck.cues.length}</span>
            <h3 title={state.mode === 'talk' ? undefined : cue?.title}>{state.mode === 'talk' ? 'Ready when you are' : cue?.title}</h3>
          </div>
          <div className="dr-notes-wrap">
            <p className="dr-notes" id="dr-cue-notes" ref={notesRef}>{notesText}</p>
            {(notesOpen || notesLong) && (
              <button type="button" className="dr-more" aria-expanded={notesOpen} aria-controls="dr-cue-notes"
                onClick={() => setNotesOpen(!notesOpen)}>
                {notesOpen ? 'Less' : 'More'} {notesOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
            )}
          </div>
          <div className="dr-controls">
            <button type="button" className="dr-icon" onClick={prev} aria-label="Previous cue"><ChevronLeft size={18} /></button>
            <button type="button" ref={presentRef} className="dr-pill primary grow dr-magnetic" onClick={() => setState((st) => ({ ...st, mode: st.mode === 'talk' ? 'present' : 'talk' }))}>
              {state.mode === 'talk' ? <Presentation size={15} /> : <MessagesSquare size={15} />}
              {state.mode === 'talk' ? 'Present' : 'Back to talk'}
            </button>
            <button type="button" className="dr-icon" onClick={next} aria-label="Next cue"><ChevronRight size={18} /></button>
          </div>
          {/* one row of small pills on phones; stacked full width on wider screens */}
          <div className="dr-tools">
            <button type="button" className={`dr-pill ${autoAdvance ? 'on' : ''}`} onClick={() => setAutoAdvance(!autoAdvance)} aria-pressed={autoAdvance}>
              <AudioLines size={15} /> <span>Voice cues {autoAdvance ? 'on' : 'off'}</span>
            </button>
            {autoAdvance && <SpeechStatus speech={speech} hint={state.mode === 'talk' ? cue?.keywords : deck.cues[state.index + 1]?.keywords} />}
            {/* copy the guest link, or send it straight to an app from the chevron */}
            <ShareLink roomName={roomName} who={shareWho} title={deck.title} />
            {/* phones: the call bar has no room for this switch, so it lives here */}
            {toggleFollow && <button type="button" className={`dr-pill dr-follow ${follow ? 'on' : ''}`} onClick={toggleFollow} aria-pressed={follow} aria-label={`Auto spotlight ${follow ? 'on' : 'off'}`}>{follow ? <UserRoundCheck size={15} /> : <Pin size={15} />}</button>}
          </div>
          <div className="dr-cue-strip" role="list" aria-label="Jump to a cue">
            {deck.cues.map((c, i) => (
              <button type="button" role="listitem" key={c.id || i} title={c.title} aria-label={`Cue ${i + 1}: ${c.title}`}
                onClick={() => setState({ index: i, mode: 'present' })}
                className={i === state.index ? (state.mode === 'present' ? 'active' : 'current') : i < state.index ? 'done' : ''}>
                {String(i + 1).padStart(2, '0')}
              </button>
            ))}
          </div>
          {deck.cues[state.mode === 'talk' ? state.index : state.index + 1] && (
            <p className="dr-up-next"><span>{state.mode === 'talk' ? 'Up first' : 'Next'}</span> {deck.cues[state.mode === 'talk' ? state.index : state.index + 1].title}</p>
          )}
          <p className="dr-keys">Right arrow next, left back, T talk</p>
        </div>
      ) : (
        <AssistantTab assistant={assistant} listen={listen} setListen={setListen} speech={speech} />
      )}
    </aside>
  );
}

function SpeechStatus({ speech, hint }) {
  const label = { muted: 'Paused while you are muted', listening: 'Listening', unsupported: 'Speech needs Chrome or Edge', blocked: 'Microphone blocked for speech', error: 'Speech error', off: 'Starting' }[speech.status];
  return (
    <div className="dr-speech">
      <span className={speech.status === 'listening' ? 'live' : ''}>{label}</span>
      {hint?.length > 0 && <p>Say {hint.map((k) => `"${k}"`).join(', ')} to advance</p>}
      {speech.heard && <p className="dr-heard">{speech.heard}</p>}
    </div>
  );
}

// short labels on the chips; the full question is what gets asked
const QUICK = [
  { label: 'Price pushback', ask: 'They pushed back on price. What do I say?' },
  { label: 'Next question', ask: 'What should I ask next?' },
  { label: 'Sum up their needs', short: 'Sum up needs', ask: 'Summarize what they care about so far' },
];

function AssistantTab({ assistant, listen, setListen, speech }) {
  const { messages, send, busy, error } = assistant;
  const [draft, setDraft] = useState('');
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  // new chat bubbles rise in from their own corner (yours from the right, the assistant's from the left)
  const tabRef = useRef(null);
  const seen = useRef(messages.length);
  useGSAP(() => {
    const before = seen.current;
    seen.current = messages.length;
    if (reduced() || !tabRef.current) return;
    const list = Array.from(tabRef.current.querySelectorAll('.dr-chat > .dr-msg'));
    const fresh = list.slice(Math.min(before, messages.length), messages.length);
    if (busy && list[messages.length]) fresh.push(list[messages.length]);
    if (!fresh.length) return;
    gsap.set(fresh, { transformOrigin: (i, el) => (el.classList.contains('user') ? '100% 100%' : '0% 100%') });
    gsap.fromTo(fresh, { autoAlpha: 0, y: 12, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: EASE.out, stagger: 0.06, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [messages.length, busy], scope: tabRef, revertOnUpdate: true });

  // quick questions come back with a short stagger once the draft is cleared
  const showQuick = !draft.trim();
  const lastQuick = useRef(showQuick);
  useGSAP(() => {
    if (!changed(lastQuick, showQuick) || !showQuick || reduced()) return;
    gsap.fromTo(gsap.utils.selector(tabRef)('.dr-quick button'), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: DUR.sm + 0.1, ease: EASE.soft, stagger: 0.04, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [showQuick], scope: tabRef, revertOnUpdate: true });

  const submit = (text) => {
    const q = (text ?? draft).trim();
    if (!q || busy) return;
    send(q);
    setDraft('');
  };
  return (
    <div className="dr-panel-body dr-assistant" ref={tabRef}>
      <div className="dr-listen-row">
        <button type="button" className={`dr-pill ${listen ? 'on' : ''}`} onClick={() => setListen(!listen)} aria-pressed={listen}>
          <AudioLines size={15} /> <span>{listen ? 'Following the call' : 'Let it follow the call'}</span>
        </button>
        {listen && <SpeechStatus speech={speech} />}
      </div>
      <div className="dr-chat">
        {messages.length === 0 && <p className="dr-notes">Ask for an answer to an objection, a next question, or a fact from your material. Only you can see this.</p>}
        {messages.map((m, i) => <div key={i} className={`dr-msg ${m.role}`}>{m.content}</div>)}
        {busy && <div className="dr-msg assistant"><Loader2 className="dr-spin" size={15} /></div>}
        {error && <p className="dr-error">{error}</p>}
        <div ref={endRef} />
      </div>
      {/* quick questions step aside as soon as the presenter starts typing */}
      {showQuick && (
        <div className="dr-quick">
          {QUICK.map((q) => (
            <button type="button" key={q.label} onClick={() => submit(q.ask)} disabled={busy} title={q.ask}>
              {q.short ? <><span className="dr-long">{q.label}</span><span className="dr-short">{q.short}</span></> : q.label}
            </button>
          ))}
        </div>
      )}
      <form className="dr-ask" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask the assistant" />
        <button type="submit" disabled={busy || !draft.trim()} aria-label="Send"><Send size={16} /></button>
      </form>
    </div>
  );
}

// ---------- room ----------

function Room({ roomName, hostRow, onLeave }) {
  const room = useRoomContext();
  const connection = useConnectionState();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const participants = useParticipants();
  const isHost = Boolean(hostRow);

  const [deck, setDeck] = useState(() => (hostRow ? { title: hostRow.title, cues: hostRow.deck?.cues || [], theme: hostRow.deck?.theme || null, collab: hostRow.deck?.collab || null, mode: cleanMode(hostRow.deck?.mode) || 'analytics' } : null));
  const [state, setState] = useState({ index: 0, mode: 'talk' });
  usePagePreload(deck?.cues, state.index);
  // booking slots guests picked, per cue, so the slide lights up the real choice
  const [liveSlots, setLiveSlots] = useState({});
  const onLiveSlot = useCallback((cueIndex, slot) => setLiveSlots((m) => ({ ...m, [cueIndex]: slot })), []);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [remotePresenterId, setRemotePresenterId] = useState(null);
  // the host's own identity is empty until the room connects, so read it on every render
  const presenterId = isHost ? localParticipant.identity : remotePresenterId;
  const [panelOpen, setPanelOpen] = useState(isHost);
  const [tab, setTab] = useState('cues');
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [listen, setListen] = useState(false);
  const [shareError, setShareError] = useState('');
  const roomTips = useFirstRun('room', isHost || null);

  // automatic spotlight: on, off, or not chosen yet (then the presenter decides)
  const [guestRecording, setGuestRecording] = useState(false);
  const [ownFollow, setOwnFollow] = useState(readFollow);
  const [hostFollow, setHostFollow] = useState(() => (isHost ? readFollow() ?? true : true));
  const followRef = useRef(hostFollow);
  followRef.current = hostFollow;

  // ----- presentation sync -----
  const parts = useRef({ id: null, parts: [] });
  const synced = useRef(false); // guest: has the deck and the place in it
  const answerAsk = useRef(null); // host: sends both to one guest
  const onData = useCallback((msg) => {
    try {
      let data = JSON.parse(new TextDecoder().decode(msg.payload));
      if (isHost) {
        if (data.type === 'ASK' && msg.from) answerAsk.current?.(msg.from.identity);
        return;
      }
      if (!isMember(msg.from)) return;
      if (data.type === 'PART') data = joinPart(parts.current, data);
      if (!data) return;
      if (data.type === 'DECK') {
        const next = sanitizeDeck(data.deck);
        // Guests fetch the brand images now, before the slide that shows them.
        [next?.collab?.sellerLogo, next?.collab?.prospectLogo, next?.collab?.presenterPhoto].forEach(warmLogo);
        setDeck(next);
        synced.current = true;
      }
      if (data.type === 'CUE' && Number.isInteger(data.index)) {
        setRemotePresenterId(msg.from.identity);
        setGuestRecording(data.rec === true);
        setState({ index: data.index, mode: data.mode === 'present' ? 'present' : 'talk' });
        setHostFollow(data.follow !== false);
      }
    } catch { /* ignore malformed */ }
  }, [isHost]);
  const { send } = useDataChannel(TOPIC, onData);
  // ----- recording: everyone is told for as long as it runs -----
  const recorder = useRecorder();
  const recording = isHost ? recorder.status === 'on' : guestRecording;
  const recordingRef = useRef(recording);
  recordingRef.current = recording;
  const recordedRef = useRef(null);
  useEffect(() => () => { if (isHost) stopRecording(); }, [isHost]);
  const publish = useCallback((obj, to) => {
    toParts(obj).reduce((sent, part) => sent.then(() => send(encode(part), { reliable: true, topic: TOPIC, ...(to ? { destinationIdentities: to } : {}) })), Promise.resolve()).catch(() => {});
  }, [send]);
  // with a calendar connected, a guest who picks a time is invited on the spot
  const [cal, setCal] = useState(false);
  useEffect(() => {
    if (!isHost) return;
    calendarStatus().then((st) => setCal(Boolean(st.connected))).catch(() => {});
  }, [isHost]);
  const publicDeck = useMemo(() => {
    if (!isHost || !deck) return null;
    const out = sanitizeDeck({ ...deck, cal });
    // the times on a booking slide are the presenter's, so the slide says so
    out.cues = out.cues.map((c) => (c.variant === 'booking' && c.extra?.slots ? { ...c, extra: { ...c.extra, zone: zoneName(new Date(`${c.extra.slots[0]}:00`)).replace(/\s/g, '') } } : c));
    return out;
  }, [isHost, deck, cal]);
  const inviteGuest = useCallback(async ({ cue: c, slot, email }) => {
    const at = c?.extra?.slots?.[slot];
    if (!at) throw new Error('this slide has no real times set');
    if (!isEmail(email)) throw new Error("that address doesn't look right");
    await scheduleCall({ deckId: hostRow.id, title: hostRow.title, start: new Date(`${at}:00`).toISOString(), minutes: c.extra.length || 30, guests: [email] });
  }, [hostRow]);
  // The host presents exactly what guests receive (same text limits and cue
  // count), with the private notes and voice phrases added back for the panel.
  const stage = useMemo(() => {
    if (!isHost) return deck;
    if (!publicDeck) return null;
    return { ...publicDeck, cues: publicDeck.cues.map((c, i) => ({ ...c, notes: deck.cues[i]?.notes || '', keywords: deck.cues[i]?.keywords || [] })) };
  }, [isHost, deck, publicDeck]);

  useEffect(() => {
    if (!isHost || connection !== ConnectionState.Connected) return;
    publish({ type: 'DECK', deck: publicDeck });
  }, [isHost, connection, publicDeck, publish]);
  useEffect(() => {
    if (!isHost || connection !== ConnectionState.Connected) return;
    publish({ type: 'CUE', index: state.index, mode: state.mode, follow: hostFollow, rec: recording });
  }, [isHost, connection, state, publish, hostFollow, recording]);
  useEffect(() => {
    if (!isHost) return undefined;
    const tell = (identity) => {
      publish({ type: 'DECK', deck: publicDeck }, [identity]);
      publish({ type: 'CUE', index: stateRef.current.index, mode: stateRef.current.mode, follow: followRef.current, rec: recordingRef.current }, [identity]);
    };
    answerAsk.current = tell;
    const onJoin = (p) => setTimeout(() => tell(p.identity), 800);
    room.on(RoomEvent.ParticipantConnected, onJoin);
    return () => { room.off(RoomEvent.ParticipantConnected, onJoin); };
  }, [room, isHost, publicDeck, publish]);
  // What the host sends on arrival can land before a guest's connection is ready
  // to hear it, and anything sent during a dropped connection is lost. So a guest
  // asks for the deck and the current slide on every connect, until they arrive.
  useEffect(() => {
    if (isHost || connection !== ConnectionState.Connected) return undefined;
    synced.current = false;
    let tries = 0;
    let timer = 0;
    const ask = () => {
      if (synced.current) return;
      publish({ type: 'ASK' });
      tries += 1;
      timer = setTimeout(ask, tries < 12 ? 1000 : 4000); // the host may not be in yet
    };
    timer = setTimeout(ask, 300);
    return () => clearTimeout(timer);
  }, [isHost, connection, publish]);
  useEffect(() => {
    const onLeft = (p) => { if (p.identity === presenterId) { setState((st) => ({ ...st, mode: 'talk' })); setGuestRecording(false); } };
    room.on(RoomEvent.ParticipantDisconnected, onLeft);
    return () => { room.off(RoomEvent.ParticipantDisconnected, onLeft); };
  }, [room, presenterId]);

  // ----- host controls -----
  const count = stage?.cues.length || 0;
  const next = useCallback(() => setState((st) => (st.mode === 'talk' ? { ...st, mode: 'present' } : { ...st, index: Math.min(count - 1, st.index + 1) })), [count]);
  const prev = useCallback(() => setState((st) => ({ mode: 'present', index: Math.max(0, st.index - 1) })), []);
  useEffect(() => {
    if (!isHost || !count) return undefined;
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (['ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); next(); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === 't') setState((st) => ({ ...st, mode: st.mode === 'talk' ? 'present' : 'talk' }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHost, count, next, prev]);

  const keywordsFor = state.mode === 'talk' ? stage?.cues[state.index]?.keywords : stage?.cues[state.index + 1]?.keywords;
  // muted means nothing listens: voice cues and the assistant's transcript pause too
  const speech = useSpeechCues({ enabled: isHost && isMicrophoneEnabled && (autoAdvance || listen), keywords: keywordsFor, onMatch: next, matching: autoAdvance });
  const speechView = isMicrophoneEnabled ? speech : { ...speech, status: 'muted', heard: '' };

  // ----- assistant -----
  const [messages, setMessages] = useState([]);
  const [askBusy, setAskBusy] = useState(false);
  const [askError, setAskError] = useState('');
  const sendAsk = useCallback(async (q) => {
    const history = [...messages, { role: 'user', content: q }];
    setMessages(history);
    setAskBusy(true);
    setAskError('');
    try {
      const { text } = await postJson('/api/demo/assist', {
        messages: history,
        deck: stage,
        brief: hostRow?.brief,
        prospect: hostRow?.prospect,
        cueIndex: stateRef.current.mode === 'present' ? stateRef.current.index : null,
        transcript: speech.transcript(),
      });
      setMessages((m) => [...m, { role: 'assistant', content: text }]);
    } catch (e) {
      setAskError(e.message);
    } finally {
      setAskBusy(false);
    }
  }, [messages, stage, hostRow, speech]);

  // ----- speaker carousel order -----
  const [order, setOrder] = useState([]);
  useEffect(() => {
    let timer;
    const onSpeakers = (speakers) => {
      clearTimeout(timer);
      // hold briefly so a cough or "mm-hm" does not reshuffle the room
      timer = setTimeout(() => {
        const ids = speakers.filter((p) => p.isSpeaking).map((p) => p.identity);
        if (ids.length) setOrder((prevOrder) => [...ids, ...prevOrder.filter((id) => !ids.includes(id))]);
      }, 650);
    };
    room.on(RoomEvent.ActiveSpeakersChanged, onSpeakers);
    return () => { clearTimeout(timer); room.off(RoomEvent.ActiveSpeakersChanged, onSpeakers); };
  }, [room]);

  const cameraTracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }], { onlySubscribed: false });
  const shareTracks = useTracks([Track.Source.ScreenShare]);
  const share = shareTracks.find((t) => isTrackReference(t));

  const presenter = participants.find((p) => p.identity === presenterId);
  const presenting = Boolean(stage && count && state.mode === 'present' && presenter && !share);
  const ids = participants.map((p) => p.identity);
  const rank = (id) => {
    const i = order.indexOf(id);
    return i === -1 ? 1000 + ids.indexOf(id) : i;
  };
  const ranked = [...ids].sort((a, b) => rank(a) - rank(b));
  const firstRemote = ranked.find((id) => id !== localParticipant.identity);
  // Spotlight: whoever spoke last (after a short hold, so a cough does not
  // reshuffle) takes the big tile and the view follows the conversation.
  const lastSpeaker = order[0] && ids.includes(order[0]) ? order[0] : null;
  // Outside a presentation the main tile never shows yourself: it follows the
  // last other person who spoke. While presenting, the spotlight follows
  // whoever is talking, the presenter included, so everyone sees the same thing.
  const lastRemote = order.find((id) => id !== localParticipant.identity && ids.includes(id)) || null;
  const following = presenting ? (lastSpeaker || presenterId)
    : share ? share.participant.identity
      : (lastRemote || firstRemote || localParticipant.identity);
  // With the switch off, the big tile stays on one person (whoever had it) until
  // they leave. The presenter's choice is everyone's, unless someone sets their own.
  const follow = ownFollow ?? hostFollow;
  const [held, setHeld] = useState(null);
  const steady = presenting ? presenterId : (isHost ? firstSeenRemote(ids, localParticipant.identity) : presenterId) || following;
  if (follow && held) setHeld(null);
  if (!follow && (!held || !ids.includes(held))) setHeld(following && order.length ? following : steady);
  const canHold = held && ids.includes(held) && (presenting || held !== localParticipant.identity);
  const featuredId = follow || share ? following : canHold ? held : steady;
  const toggleFollow = () => {
    setOwnFollow(!follow);
    try { localStorage.setItem(FOLLOW_KEY, follow ? 'off' : 'on'); } catch { /* remembered for this call only */ }
    if (isHost) setHostFollow(!follow);
  };
  const sideIds = ranked.filter((id) => id !== featuredId);

  // ----- waiting room (host only, until the first guest arrives) -----
  const others = participants.filter((p) => p.identity !== localParticipant.identity);
  const [waitHidden, setWaitHidden] = useState(false);
  const waiting = isHost && connection === ConnectionState.Connected && count > 0 && others.length === 0
    && state.mode === 'talk' && !share && !waitHidden;
  // When the first guest walks in, the waiting room stays a beat longer for a
  // "<Name> joined" moment. Set during render so it never unmounts in between.
  const [joinedName, setJoinedName] = useState(null);
  const [wasWaiting, setWasWaiting] = useState(false);
  if (waiting !== wasWaiting) {
    setWasWaiting(waiting);
    if (!waiting && others.length > 0) setJoinedName(others[0].name || 'Your guest');
    else if (waiting) setJoinedName(null);
  }
  const guestName = (hostRow?.prospect?.contact || stage?.collab?.prospectName || hostRow?.prospect?.company || '').trim().slice(0, 40);
  // the guest link's message and preview greet the guest by name and say who and what it is
  const shareWho = useMemo(() => ({
    host: localParticipant.name || '', title: hostRow?.title || stage?.title || '', guest: hostRow?.prospect?.contact || '',
  }), [localParticipant.name, hostRow, stage?.title]);

  const frameRef = useRef(null);
  const { w, h } = useSize(frameRef);
  // the panel floats over the call, so the stage keeps its full width
  const inset = 0;
  // while waiting (and through the "joined" moment), your own tile tucks into the
  // corner so the waiting room has the stage; the guest's tile takes over after
  const stageMode = presenting || Boolean(share) || waiting || Boolean(joinedName);
  // on a phone the panel is a bottom sheet, so it steps aside once for the waiting room
  const tuckedPanel = useRef(false);
  useEffect(() => {
    if (!waiting || tuckedPanel.current || w > 900) return;
    tuckedPanel.current = true;
    setPanelOpen(false);
  }, [waiting, w]);
  const dockRef = useRef(null);
  const dockW = useWidth(dockRef, isHost ? 368 : 250);
  const compactDock = w < 560;
  const presenterName = participants.find((p) => p.identity === presenterId)?.name || '';
  // phones: the camera tiles float as a small group that can be dragged, and
  // the panels move by their grab handles; both remember their spot per device
  const phone = isPhoneView(w, h);
  const [pipSpots, setPipSpots] = useState(() => ({ talk: loadPos(PIP_KEYS.talk), present: loadPos(PIP_KEYS.present), n: 0 }));
  const layout = phone
    ? phoneLayout({ w, h, featuredId, sideIds, stageMode, presenting, spot: pipSpots[presenting ? 'present' : 'talk'], dockW })
    : computeLayout({ w, h, featuredId, sideIds, stageMode, inset, dockW });
  const { rects, sideTop, bandTop } = layout;
  const pipRef = useRef(null);
  pipRef.current = layout.pip || null;
  usePipDrag(frameRef, pipRef, (spot, group) => {
    savePos(PIP_KEYS[group.mode], spot);
    setPipSpots((st) => ({ ...st, [group.mode]: spot, n: st.n + 1 }));
  });
  useLayoutEffect(() => settlePip(frameRef.current), [pipSpots]);
  usePanelDrag(frameRef, PANEL_DRAGS, phone);

  const toggleShare = async () => {
    setShareError('');
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled, { audio: true });
    } catch (e) {
      if (e?.name !== 'NotAllowedError') setShareError('Screen share failed. Try again.');
    }
  };

  // ----- motion -----
  // arrival: top badges drop in, the dock rises and its buttons pop in turn
  useGSAP(() => {
    if (reduced()) return;
    const q = gsap.utils.selector(frameRef);
    const tl = gsap.timeline({ delay: 0.05 });
    tl.fromTo(q('.dr-top > .dr-badge:not(.center), .dr-top > .dr-me, .dr-top > .theme-toggle'), { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.07, clearProps: 'transform,opacity,visibility' });
    // the center badge is centred with a CSS transform, so it only fades
    tl.fromTo(q('.dr-top > .dr-badge.center'), { autoAlpha: 0 }, { autoAlpha: 1, duration: DUR.md, ease: 'power2.out', clearProps: 'opacity,visibility' }, 0.08);
    if (dockRef.current) {
      tl.fromTo(dockRef.current, { xPercent: -50, x: 0, y: 28, autoAlpha: 0 }, { xPercent: -50, x: 0, y: 0, autoAlpha: 1, duration: DUR.lg, ease: EASE.out, clearProps: 'transform,opacity,visibility' }, 0.1);
      tl.fromTo(dockRef.current.querySelectorAll('.dr-dock-btn'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: EASE.spring, stagger: 0.035, clearProps: 'transform,opacity,visibility' }, 0.22);
    }
  }, { scope: frameRef });

  // dock buttons dip when pressed and spring back on release
  useGSAP((_, contextSafe) => {
    const dock = dockRef.current;
    if (!dock || reduced()) return undefined;
    const down = contextSafe((e) => {
      const btn = e.target.closest?.('.dr-dock-btn');
      if (!btn) return;
      gsap.to(btn, { scale: 0.88, duration: 0.12, ease: 'power2.out', overwrite: 'auto' });
      const release = contextSafe(() => {
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
        gsap.to(btn, { scale: 1, duration: 0.5, ease: 'back.out(3)', overwrite: 'auto', clearProps: 'transform' });
      });
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
    });
    dock.addEventListener('pointerdown', down);
    return () => dock.removeEventListener('pointerdown', down);
  }, { scope: frameRef });

  // presenting on or off: the present toggle and the cue arrows that appear pop in
  const dockKey = `${state.mode}-${compactDock}`;
  const lastDock = useRef(dockKey);
  useGSAP(() => {
    if (!changed(lastDock, dockKey) || reduced() || !dockRef.current) return;
    const btns = dockRef.current.querySelectorAll('[aria-label="Previous cue"], [aria-label="Next cue"], [aria-label="Present"], [aria-label="Stop presenting"]');
    if (!btns.length) return;
    gsap.fromTo(btns, { scale: 0.6 }, { scale: 1, duration: 0.45, ease: EASE.spring, stagger: 0.04, clearProps: 'transform' });
  }, { dependencies: [dockKey], scope: frameRef, revertOnUpdate: true });

  // status dots pop when the connection settles or someone joins or leaves
  const lastConn = useRef(connection);
  useGSAP(() => {
    if (!changed(lastConn, connection) || reduced()) return;
    gsap.fromTo(gsap.utils.selector(frameRef)('.dr-badge.center .dr-dot'), { scale: 0.3 }, { scale: 1, duration: 0.6, ease: 'back.out(3)', clearProps: 'transform' });
  }, { dependencies: [connection], scope: frameRef, revertOnUpdate: true });
  const lastCount = useRef(participants.length);
  useGSAP(() => {
    if (!changed(lastCount, participants.length) || reduced()) return;
    gsap.fromTo(gsap.utils.selector(frameRef)('.dr-badge:not(.center) .dr-dot'), { scale: 0.3 }, { scale: 1, duration: 0.6, ease: 'back.out(3)', clearProps: 'transform' });
  }, { dependencies: [participants.length], scope: frameRef, revertOnUpdate: true });

  // collapsed panel: the next-cue card's text crossfades up when the cue changes
  const nextKey = `${state.index}-${state.mode}`;
  const lastNext = useRef(nextKey);
  useGSAP(() => {
    if (!changed(lastNext, nextKey) || reduced()) return;
    const card = frameRef.current?.querySelector('.dr-next-card');
    if (!card) return;
    gsap.fromTo(card.querySelectorAll('.dr-next-tag, strong, .dr-next-say'), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.05, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [nextKey], scope: frameRef, revertOnUpdate: true });

  const cue = stage?.cues[state.index];
  // The waiting room sits between the top badges and the bottom band (your tile
  // and the dock), left of the floating panel or above it when it is a bottom sheet.
  const waitBox = (() => {
    const narrowView = w <= 900;
    const side = narrowView ? 12 : 24;
    // a tile group dragged to the top pushes the card down instead
    const top = narrowView ? Math.max(76, layout.pip?.topGroup ? layout.pip.topGroup.y + layout.pip.topGroup.h + 12 : 0) : 84;
    let bottom = h - bandTop + 16;
    if (narrowView && panelOpen) bottom = Math.max(bottom, h * 0.46 + 84 + 12);
    const right = !narrowView && panelOpen ? 24 + 340 + 20 : side;
    return { top, left: side, right, bottom: Math.min(bottom, h - top - 120) };
  })();
  const shareRect = (() => {
    const left = 20;
    const right = w - inset - 20;
    const topY = 76;
    const bottomY = bandTop - 20;
    return { left, top: topY, width: Math.max(200, right - left), height: Math.max(160, bottomY - topY) };
  })();

  return (
    <div className="dr-frame" ref={frameRef}>
      {/* the only part a recording ever captures: slides and people, nothing private (recorder.js) */}
      <div className="dr-recorded" ref={recordedRef}>
      {presenting && cue && (
        // The slide fills the stage left of the host panel. Overlay positions are
        // mapped into slide units so copy ends above the camera tile, the visual
        // stays left of the guests column, and nothing sits under the badges or dock.
        <div className="dr-stage" style={{ right: inset }}>
          <SlidePlayer
            playKey={`${state.index}-${cue.id}-${stage.mode}`}
            inputProps={({ scale, offY }) => {
              // screen distances from the stage edges, converted to slide units
              const fromTop = (px) => Math.max(0, px - offY) / scale;
              const fromBottom = (px) => Math.max(0, px - offY) / scale;
              const tile = rects[featuredId];
              return {
                cue: Number.isInteger(liveSlots[state.index]) ? { ...cue, live: { slot: liveSlots[state.index] } } : cue,
                mode: stage.mode, theme: stage.theme, collab: stage.collab, index: state.index, total: count, layout: 'call',
                safe: {
                  copyTop: fromTop(76 + 28),
                  // phones: the tiles' home spot, so dragging them never reflows the slide
                  copyBottom: fromBottom(phone ? h - sideTop + 24 : tile ? h - tile.y + 24 : h - bandTop + 24),
                  visTop: fromTop(80),
                  visBottom: fromBottom(h - Math.min(sideTop, h - DOCK_BOTTOM - DOCK_H) + 16),
                  visRight: 40 / scale,
                },
              };
            }}
          />
          <LiveLayer isHost={isHost} cueIndex={state.index} cue={cue} deckId={hostRow?.id} roomName={roomName} onSlot={onLiveSlot} hasBell={stage.mode === 'bell'}
            canInvite={!isHost && Boolean(stage.cal && cue.extra?.slots)} onInvite={cal ? inviteGuest : null} />
        </div>
      )}

      {share && (
        <div className="dr-share" style={shareRect}>
          <VideoTrack trackRef={share} />
          <span className="dr-name">{share.participant.isLocal ? 'You are sharing' : `${share.participant.name || 'Guest'} is sharing`}</span>
        </div>
      )}

      {cameraTracks.map((t) => {
        const id = t.participant.identity;
        const rect = rects[id];
        if (!rect) return null;
        return <Tile key={id} trackRef={t} rect={rect} compact={rect.compact} hidden={rect.hidden} presenting={presenting && id === presenterId} spotlight={stageMode && id === featuredId} named={isHost && recording} />;
      })}
      </div>

      <div className="dr-top">
        {/* the title shrinks with a real ellipsis; the dot and the count never clip */}
        <div className="dr-badge dr-room-badge">
          <span className="dr-dot" />
          <span className="dr-badge-title">{stage?.collab?.sellerName && stage?.collab?.prospectName ? `${stage.collab.sellerName} for ${stage.collab.prospectName}` : stage?.title || roomName}</span>
          <span className="dr-sep" />
          <span className="dr-badge-count">{participants.length} in call</span>
        </div>
        <div className={`dr-badge center ${connection === ConnectionState.Connected ? 'ok' : 'warn'}`}>
          <span className="dr-dot" />{connection === ConnectionState.Connected ? 'Connected' : connection === ConnectionState.Reconnecting ? 'Reconnecting' : 'Connecting'}
        </div>
        {recording && <RecordingSign host={isHost ? '' : presenterName} />}
        <div className="dr-me" style={{ marginRight: inset }} title={localParticipant.name}>
          <CrewAvatar participant={localParticipant} speaking={false} size={40} />
        </div>
        {/* top right corner: above the host panel, never over it or the badges */}
        <ThemeToggle />
      </div>

      {isHost && roomTips.open && (
        <div className="dr-tip" role="dialog" aria-label="Presenter tips" style={{ right: inset ? inset + 20 : 20 }}>
          <strong><Presentation size={16} /> You are the presenter</strong>
          <ol>
            <li><Link2 size={14} /> Copy the guest link from your panel and send it to your prospect.</li>
            <li><ChevronRight size={14} /> Press Present or the right arrow to start, left arrow to go back, T to return to the call.</li>
            <li><AudioLines size={14} /> Turn on voice cues to advance when you say a cue phrase.</li>
            <li><Sparkles size={14} /> Open the Assistant for objection answers only you can see.</li>
          </ol>
          <button type="button" className="dr-pill primary" onClick={roomTips.close}>Got it</button>
        </div>
      )}

      {isHost && stage && (waiting || joinedName) && (
        <WaitingRoom
          style={waitBox}
          cues={stage.cues} mode={stage.mode} theme={stage.theme} collab={stage.collab}
          title={stage.title} guestName={guestName}
          roomName={roomName} shareWho={shareWho}
          onStart={() => setState((st) => ({ ...st, mode: 'present' }))}
          onHide={() => setWaitHidden(true)}
          joinedName={waiting ? null : joinedName}
          onExited={() => setJoinedName(null)}
        />
      )}

      {isHost && panelOpen && count > 0 && (
        <HostPanel tab={tab} setTab={setTab} deck={stage} state={state} setState={setState} next={next} prev={prev}
          onClose={() => setPanelOpen(false)} autoAdvance={autoAdvance} setAutoAdvance={setAutoAdvance}
          listen={listen} setListen={setListen} speech={speechView} roomName={roomName} shareWho={shareWho} follow={follow} toggleFollow={compactDock ? toggleFollow : null}
          assistant={{ messages, send: sendAsk, busy: askBusy, error: askError }} />
      )}

      {isHost && !panelOpen && count > 0 && !waiting && (() => {
        const upIndex = state.mode === 'talk' ? state.index : state.index + 1;
        const up = stage.cues[upIndex];
        const say = up?.keywords?.slice(0, 2) || [];
        return (
          <div className="dr-next-card">
            {/* phones: drag the card by this pill; double tap puts it back */}
            <div className="dr-grab" aria-hidden="true" title="Drag to move, double tap to reset"><span /></div>
            <button type="button" className="dr-next-open" onClick={() => { setPanelOpen(true); setTab('cues'); }} aria-label="Open the cue panel">
              <span className="dr-next-tag">{up ? (state.mode === 'talk' ? 'Up first' : 'Next cue') : 'Last cue'}{up && <em>{String(upIndex + 1).padStart(2, '0')} of {count}</em>}</span>
              <strong>{up ? up.title : 'You are on the final cue'}</strong>
              {up && autoAdvance && say.length > 0 && <span className="dr-next-say"><AudioLines size={13} /> {isMicrophoneEnabled ? `Say ${say.map((k) => `"${k}"`).join(' or ')}` : 'Voice cues paused while muted'}</span>}
            </button>
          </div>
        );
      })()}

      <div className="dr-dock" ref={dockRef} style={{ marginLeft: -inset / 2 }}>
        <button type="button" className={`dr-dock-btn ${isMicrophoneEnabled ? '' : 'off'}`} aria-label="Microphone"
          onClick={() => localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}>
          {isMicrophoneEnabled ? <Mic size={18} /> : <MicOff size={18} />}
        </button>
        <button type="button" className={`dr-dock-btn ${isCameraEnabled ? '' : 'off'}`} aria-label="Camera"
          onClick={() => localParticipant.setCameraEnabled(!isCameraEnabled)}>
          {isCameraEnabled ? <Video size={18} /> : <VideoOff size={18} />}
        </button>
        <button type="button" className={`dr-dock-btn ${isScreenShareEnabled ? 'on' : ''}`} aria-label="Share screen" onClick={toggleShare}>
          <MonitorUp size={18} />
        </button>
        {!(isHost && compactDock) && (
          <button type="button" className={`dr-dock-btn ${follow ? 'on' : ''}`} onClick={toggleFollow} aria-pressed={follow} aria-label="Automatic spotlight"
            title={follow ? 'Automatic spotlight is on: the big picture follows whoever talks. Click to hold it still.' : 'Automatic spotlight is off: the big picture stays put. Click to follow whoever talks.'}>
            {follow ? <UserRoundCheck size={18} /> : <Pin size={18} />}
          </button>
        )}
        {isHost && !compactDock && <RecordButton room={room} element={recordedRef} deckId={hostRow.id} title={stage?.title || hostRow.title} />}
        {isHost && count > 0 && (
          <>
            <span className="dr-dock-sep" />
            {state.mode === 'present' && !compactDock && <button type="button" className="dr-dock-btn" aria-label="Previous cue" onClick={prev}><ChevronLeft size={18} /></button>}
            <button type="button" className={`dr-dock-btn ${state.mode === 'present' ? 'on' : ''}`} aria-label={state.mode === 'present' ? 'Stop presenting' : 'Present'}
              onClick={() => setState((st) => ({ ...st, mode: st.mode === 'talk' ? 'present' : 'talk' }))}>
              <Presentation size={18} />
            </button>
            {state.mode === 'present' && !compactDock && <button type="button" className="dr-dock-btn" aria-label="Next cue" onClick={next}><ChevronRight size={18} /></button>}
            {!compactDock && <button type="button" className={`dr-dock-btn ${panelOpen && tab === 'assistant' ? 'on' : ''}`} aria-label="Assistant"
              onClick={() => { setPanelOpen(true); setTab('assistant'); }}>
              <Sparkles size={18} />
            </button>}
            <button type="button" className="dr-dock-btn" aria-label={panelOpen ? 'Hide panel' : 'Show panel'} onClick={() => setPanelOpen(!panelOpen)}>
              {panelOpen ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />}
            </button>
          </>
        )}
        <span className="dr-dock-sep" />
        <button type="button" className="dr-dock-btn leave" aria-label="Leave" onClick={() => { room.disconnect(); onLeave(); }}>
          <PhoneOff size={18} />
        </button>
      </div>
      {recording && !isHost && <RecordingNotice host={presenterName} />}
      {shareError && <p className="dr-toast">{shareError}</p>}
      <RoomAudioRenderer />
    </div>
  );
}

// The in-call stage on its own (used by integration checks that supply their own LiveKit session).
export { Room as DemoRoomStage };

// ---------- lobby + entry ----------

// Ask for the camera and microphone up front (host launch only), then let go of
// them at once: the room turns them on again after the sweep without a second
// prompt. Camera and mic together first; when the camera is refused, missing
// or busy, the microphone alone, so any prompt the room would raise later is
// answered here. A refusal is fine (the room already copes with no mic), so
// this never throws.
async function primeDevices() {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
  if (!md?.getUserMedia) return;
  const grab = async (constraints) => {
    const stream = await md.getUserMedia(constraints);
    stream.getTracks().forEach((t) => t.stop());
  };
  try {
    await grab({ audio: true, video: true });
  } catch {
    try { await grab({ audio: true }); } catch { /* no mic either: the room handles it */ }
  }
}

export default function DemoRoom() {
  const { room: roomName } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const deckId = params.get('deck');
  const invite = params.get('invite');
  const [name, setName] = useState(currentUser?.displayName || '');
  const [hostRow, setHostRow] = useState(null);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState(deckId && currentUser ? 'loading' : 'idle');
  const [error, setError] = useState('');
  const [left, setLeft] = useState(false);
  // the host's launch: wait for the rocket to clear the button and the token to
  // arrive, then slide the screen over into the room
  const [pending, setPending] = useState(null);
  const [flown, setFlown] = useState(false);
  const [sweep, setSweep] = useState(false);
  useEffect(() => {
    if (pending && flown && !sweep && !session) setSweep(true);
  }, [pending, flown, sweep, session]);
  // a deploy never reloads the page under a launch or a live call (demo/version.js)
  const busy = Boolean(session) || sweep || status === 'asking' || status === 'joining';
  useEffect(() => {
    if (!busy) return undefined;
    holdReload(true);
    return () => holdReload(false);
  }, [busy]);

  useEffect(() => {
    if (!deckId || !currentUser) return;
    getDeck(deckId)
      .then((row) => {
        // a teammate's deck carries its owner's name and photo; the person presenting is you
        const c = row?.deck?.collab;
        if (c && row.owner_id && row.owner_id !== currentUser.uid) {
          row.deck = { ...row.deck, collab: { ...c, presenterName: currentUser.displayName || 'Presenter', presenterPhoto: currentUser.photoURL || null } };
        }
        setHostRow(row);
        setStatus('idle');
      })
      .catch((e) => { setError(e.message); setStatus('idle'); });
  }, [deckId, currentUser]);

  const join = async (e) => {
    e.preventDefault();
    setError('');
    // the token is asked for straight away; the host's launch first gets the
    // camera and microphone prompt out of the way, so it never pops up in the
    // middle of the rocket and the sweep
    const tokenAsk = postJson('/api/token', {
      roomName,
      participantName: name.trim(),
      ...(invite ? { invite } : {}),
    }, { auth: Boolean(currentUser) });
    tokenAsk.catch(() => {}); // read below
    if (hostRow) {
      setStatus('asking');
      await primeDevices();
    }
    setStatus('joining');
    try {
      const { token } = await tokenAsk;
      if (hostRow) setPending({ token });
      else setSession({ token });
    } catch (err) {
      setPending(null);
      setFlown(false);
      setError(err.message === 'Failed to fetch' ? "Can't reach Bell right now. Check your connection and try again." : err.message);
      setStatus('idle');
    }
  };

  const leave = () => {
    setSession(null);
    if (currentUser) navigate('/demo');
    else setLeft(true);
  };

  // ----- lobby motion -----
  const lobbyRef = useRef(null);
  const joinRef = useRef(null);
  const screen = left ? 'left' : session ? 'room' : 'lobby';
  const lq = gsap.utils.selector(lobbyRef);
  // the main button fades up to whatever opacity its state asks for (a disabled pill stays dimmed)
  const fadeInButton = (extra) => lq('.dr-lobby-card > .dr-pill').map((el) => gsap.fromTo(el, { autoAlpha: 0 },
    { autoAlpha: parseFloat(getComputedStyle(el).opacity) || 1, duration: DUR.md, ease: 'power2.out', clearProps: 'opacity,visibility', ...extra }));

  // the card rises in, then its rows follow one by one and the logo swings upright
  useGSAP(() => {
    if (screen === 'room' || reduced()) return;
    const tl = gsap.timeline();
    tl.fromTo(lq('.dr-lobby-card'), { autoAlpha: 0, y: 28, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: DUR.lg, ease: EASE.out, clearProps: 'transform,opacity,visibility' });
    tl.fromTo(lq('.dr-lobby-card > :not(.dr-pill)'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.06, clearProps: 'transform,opacity,visibility' }, 0.12);
    // the button is magnetic (it owns its transform), so it only fades in
    tl.add(fadeInButton(), 0.42);
    tl.fromTo(lq('.dr-lobby-brand .bell-logo'), { rotation: -24, scale: 0.6 }, { rotation: 0, scale: 1, duration: 0.7, ease: EASE.spring, clearProps: 'transform' }, 0.16);
  }, { dependencies: [screen], scope: lobbyRef, revertOnUpdate: true });

  // the host's deck arrives: title and line refresh, the Launch button fades in
  const hostKey = hostRow ? 'host' : 'guest';
  const lastHost = useRef(hostKey);
  useGSAP(() => {
    if (!changed(lastHost, hostKey) || screen !== 'lobby' || reduced()) return;
    gsap.fromTo(lq('.dr-lobby-card > .dr-tag'), { autoAlpha: 0, scale: 0.8 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: EASE.spring, clearProps: 'transform,opacity,visibility', overwrite: 'auto' });
    gsap.fromTo(lq('.dr-lobby-card > h1, .dr-lobby-card > p:not(.dr-error)'), { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: DUR.md, ease: EASE.out, stagger: 0.05, clearProps: 'transform,opacity,visibility', overwrite: 'auto' });
    fadeInButton({ overwrite: 'auto' });
  }, { dependencies: [hostKey], scope: lobbyRef, revertOnUpdate: true });

  // an error slides down into place
  useGSAP(() => {
    if (!error || reduced()) return;
    gsap.fromTo(lq('.dr-lobby-card > .dr-error'), { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: DUR.sm + 0.1, ease: EASE.soft, clearProps: 'transform,opacity,visibility' });
  }, { dependencies: [error], scope: lobbyRef, revertOnUpdate: true });

  // the guest Join demo button is magnetic while it can be pressed
  const joinDisabled = status !== 'idle' || !name.trim();
  useGSAP((_, contextSafe) => {
    if (joinDisabled) return undefined;
    return magneticPress(joinRef.current, contextSafe, 0); // press only: it sits inside the name pill
  }, { dependencies: [joinDisabled, hostKey, screen], scope: lobbyRef, revertOnUpdate: true });

  if (left) {
    return (
      <div className="dr-lobby" ref={lobbyRef}>
        <div className="dr-lobby-card">
          <ThemeToggle />
          <div className="dr-lobby-brand"><BellLogo size={40} /><span>Bell Live</span></div>
          <h1>Thanks for joining{name.trim() ? `, ${name.trim().split(/\s+/)[0]}` : ''}</h1>
          <p>That call ran right in your browser, presentation included. {INVITE_ONLY ? 'See how it works.' : 'Want to run your own like that?'}</p>
          <div className="dr-left-actions">
            <Link className="dr-pill primary" to={INVITE_ONLY ? '/' : '/demo?mode=signup'}>{INVITE_ONLY ? 'See Bell Live' : 'Try Bell Live'} <ArrowRight size={16} /></Link>
            {/* leaving by accident, or a dropped connection, is one tap to undo */}
            <button type="button" className="dr-pill" onClick={() => { setError(''); setStatus('idle'); setLeft(false); }}>Rejoin the call</button>
          </div>
          {!INVITE_ONLY && <Link className="dr-left-more" to="/">See how it works first</Link>}
        </div>
      </div>
    );
  }

  const overlay = sweep ? <LaunchSweep subtitle={hostRow?.title} onCover={() => setSession(pending)} onDone={() => { setSweep(false); setPending(null); setFlown(false); }} /> : null;

  if (!session) {
    return (
      <>
      {overlay}
      <div className="dr-lobby" ref={lobbyRef}>
        <form className="dr-lobby-card" onSubmit={join}>
          <ThemeToggle />
          <div className="dr-lobby-brand"><BellLogo size={40} /><span>Bell Live</span></div>
          {hostRow?.deck?.collab
            ? <span style={themeVars(hostRow.deck.theme)}><CollabBadge collab={hostRow.deck.collab} size="md" /></span>
            : <span className="dr-tag">{hostRow ? 'You are presenting' : 'Live demo'}</span>}
          <h1>{hostRow?.title || 'Join the demo'}</h1>
          <p>{hostRow ? `${hostRow.deck?.cues?.length || 0} cues ready. Guests join from the link in your panel.` : 'Enter your name to join with camera and microphone.'}</p>
          {error && <p className="dr-error">{error}</p>}
          {/* name and the main button share one pill, so the row stays compact */}
          <div className="dr-lobby-go">
          <input className="dr-input" aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required autoFocus />
          {/* the host launches the demo (a rocket flies across and smoke fills the button); guests join it */}
          {hostRow ? (
            <LaunchButton compact going={status === 'joining'} pressed={status === 'asking'} disabled={status !== 'idle' || !name.trim()} onFlown={() => setFlown(true)}
              label={status === 'loading' ? 'Loading your deck' : status === 'joining' ? 'Launching' : 'Launch demo'} />
          ) : (
            <button type="submit" ref={joinRef} className="dr-pill primary dr-lobby-btn" disabled={joinDisabled}>
              {status !== 'idle' ? <Loader2 className="dr-spin" size={17} /> : <Video size={17} />}
              {status === 'loading' ? 'Loading your deck' : status === 'joining' ? 'Joining' : 'Join demo'}
            </button>
          )}
          </div>
        </form>
      </div>
      </>
    );
  }

  return (
    <>
    {overlay}
    <LiveKitRoom serverUrl={import.meta.env.VITE_LIVEKIT_URL} token={session.token} connect video audio
      options={{ adaptiveStream: true, dynacast: true }} onDisconnected={leave} style={{ height: '100%' }}>
      <Room roomName={roomName} hostRow={hostRow} onLeave={leave} />
    </LiveKitRoom>
    </>
  );
}
