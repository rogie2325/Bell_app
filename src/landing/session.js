// Whether this browser holds a Supabase session, read straight from storage so
// the landing never loads the Supabase client. An expired session simply falls
// through to the sign-in screen at /demo.
import { useSyncExternalStore } from 'react';

const KEY = (() => {
  try { return `sb-${new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0]}-auth-token`; } catch { return null; }
})();

export const hasSession = () => {
  try { return Boolean(KEY && localStorage.getItem(KEY)); } catch { return false; }
};

const subscribe = (fn) => {
  const on = (e) => { if (!e.key || e.key === KEY) fn(); };
  window.addEventListener('storage', on);
  return () => window.removeEventListener('storage', on);
};

export const useSignedIn = () => useSyncExternalStore(subscribe, hasSession, () => false);
