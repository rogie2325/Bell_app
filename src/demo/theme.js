// Light or dark, picked by the user and remembered per device. Light is the
// default and the system setting is never followed. The inline script in
// index.html applies the saved choice before first paint; this module keeps
// <html data-theme>, the theme-color meta and every toggle in sync after that.
import { useSyncExternalStore } from 'react';

export const THEME_KEY = 'bell-theme';
const EVENT = 'bell-theme-change';
const META = { light: '#f6f7fb', dark: '#0B0C14' };

const root = () => (typeof document === 'undefined' ? null : document.documentElement);

export function getTheme() {
  return root()?.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function apply(theme) {
  const el = root();
  if (!el) return;
  if (theme === 'dark') el.setAttribute('data-theme', 'dark');
  else el.removeAttribute('data-theme');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', META[theme]);
}

export function setTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  apply(next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode: the choice lasts this visit */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
}

export const toggleTheme = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark');

// Calls fn(theme) on every change, here or in another tab on this device.
export function subscribeTheme(fn) {
  const onLocal = () => fn(getTheme());
  const onStorage = (e) => {
    if (e.key !== THEME_KEY) return;
    apply(e.newValue === 'dark' ? 'dark' : 'light');
    fn(getTheme());
  };
  window.addEventListener(EVENT, onLocal);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(EVENT, onLocal); window.removeEventListener('storage', onStorage); };
}

export function useTheme() {
  return useSyncExternalStore(subscribeTheme, getTheme, () => 'light');
}
