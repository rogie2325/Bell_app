// Stale build guard. A tab left open across a deploy keeps running the old
// bundle on every in-app navigation (the router never reloads the page). In
// production builds we remember which /assets/index-*.js this page booted
// with, and look at the live index again when the tab becomes visible and
// before a room opens. If the deploy has moved on, the page reloads, but only
// at a safe moment: on a route change, or on becoming visible while no call or
// launch is running and no editor is open. Never during a live call.
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ENABLED = Boolean(import.meta.env.PROD);
const INDEX_RE = /\/assets\/index-[\w.-]+\.js/;
const TRIED_KEY = 'bell-build-reload';
const MIN_GAP = 20000; // between checks when the tab keeps flipping visible
const ROOM_GAP = 3000; // entering a room checks almost every time

let booted = null; // pathname of the script this page started with
let latest = null; // pathname the server last said is current
let checking = null; // the fetch in flight, shared
let lastCheck = 0;
let holds = 0; // a call or launch in progress
let path = typeof window !== 'undefined' ? window.location.pathname : '/';

const scriptPath = (src) => {
  try { return new URL(src, window.location.href).pathname; } catch { return null; }
};

function bootScript() {
  const el = document.querySelector('script[type="module"][src*="/assets/index-"]');
  return el ? scriptPath(el.getAttribute('src')) : null;
}

const isRoom = (p) => p.startsWith('/demo/room/');
const isEditor = (p) => p === '/demo/new' || p.startsWith('/demo/edit/');
const stale = () => Boolean(booted && latest && latest !== booted);

function check(gap) {
  if (!ENABLED || !booted) return Promise.resolve(false);
  if (checking) return checking;
  if (Date.now() - lastCheck < gap) return Promise.resolve(stale());
  lastCheck = Date.now();
  checking = fetch('/index.html', { cache: 'no-store', credentials: 'same-origin' })
    .then((res) => (res.ok ? res.text() : ''))
    .then((html) => {
      const m = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/g) || [];
      const src = m.map((tag) => tag.match(/src="([^"]+)"/)?.[1]).find((s) => s && INDEX_RE.test(s));
      if (src) latest = scriptPath(src);
      return stale();
    })
    .catch(() => false)
    .finally(() => { checking = null; });
  return checking;
}

function reload() {
  if (!stale() || holds > 0) return;
  // one try per new build: if the server still hands back the old page, do not loop
  try {
    if (sessionStorage.getItem(TRIED_KEY) === latest) return;
    sessionStorage.setItem(TRIED_KEY, latest);
  } catch { /* storage blocked: reload anyway */ }
  window.location.reload();
}

// Call once at startup (main.jsx).
export function startVersionWatch() {
  if (!ENABLED || booted !== null) return;
  booted = bootScript() || '';
  if (!booted) return;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    check(MIN_GAP).then((isStale) => {
      // an open editor waits for the next route change (it saves as it leaves)
      if (isStale && holds === 0 && !isEditor(path)) reload();
    });
  });
}

// A call or a launch holds reloads off while it runs.
export function holdReload(on) {
  holds = Math.max(0, holds + (on ? 1 : -1));
}

// Route changes are safe moments; entering a room also checks first.
export function useVersionWatch() {
  const { pathname } = useLocation();
  useEffect(() => {
    path = pathname;
    if (!ENABLED || !booted) return;
    if (stale()) { reload(); return; }
    if (isRoom(pathname)) check(ROOM_GAP).then((isStale) => { if (isStale && path === pathname) reload(); });
  }, [pathname]);
}
