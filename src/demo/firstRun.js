import { useCallback, useState } from 'react';

// Remembers that a guide was seen in this browser (convenience only).
const read = (k) => { try { return localStorage.getItem(k); } catch { return '1'; } };
const write = (k) => { try { localStorage.setItem(k, '1'); } catch { /* private mode */ } };

export function useFirstRun(key) {
  const [open, setOpen] = useState(() => !read(key));
  const close = useCallback(() => { write(key); setOpen(false); }, [key]);
  const reopen = useCallback(() => setOpen(true), []);
  return { open, close, reopen };
}
