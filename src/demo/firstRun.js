import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

// A guide that opens by itself once per account. It is remembered on the account,
// not in the browser, so signing in somewhere else never shows it again.
// `fresh` says whether this person looks new: true, false (they have plainly used
// this before, so it is settled without opening), or null while that is loading.
export function useFirstRun(id, fresh = true) {
  const { currentUser, markSeen } = useAuth();
  const [open, setOpen] = useState(false);
  const due = Boolean(currentUser) && !currentUser.seen?.[id] && fresh !== null;
  useEffect(() => {
    if (!due) return;
    // settled as it opens: a reload halfway through does not start it over
    if (fresh) setOpen(true);
    markSeen(id);
  }, [due, fresh, id, markSeen]);
  const close = useCallback(() => setOpen(false), []);
  const reopen = useCallback(() => setOpen(true), []);
  return { open, close, reopen };
}
