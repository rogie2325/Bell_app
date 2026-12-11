// Bell sign-in for the Zoom and Meet apps. Each presenter signs in with their
// own Bell account and sees their own decks plus their team's shared ones;
// Bell's database rules decide that, the same as on bell-live.app. Supabase
// is loaded only when needed, so the apps still open where it isn't set up.
import { useCallback, useEffect, useState } from 'react';

const load = () => Promise.all([import('../supabase'), import('../demo/api')]);

export function useBellAccount() {
  const [user, setUser] = useState(undefined); // undefined while checking, null when signed out
  const [status, setStatus] = useState(null); // billing status: { calls, plan, ... }
  const [ready, setReady] = useState(true);

  useEffect(() => {
    let off = () => {};
    let alive = true;
    load().then(([{ supabase }]) => {
      supabase.auth.getSession().then(({ data }) => { if (alive) setUser(data.session?.user || null); });
      const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user || null));
      off = () => data.subscription.unsubscribe();
    }).catch(() => { if (alive) { setReady(false); setUser(null); } });
    return () => { alive = false; off(); };
  }, []);

  useEffect(() => {
    if (!user) { setStatus(null); return; }
    load().then(([, api]) => api.postJson('/api/billing', { action: 'status' })).then(setStatus).catch(() => setStatus({ calls: false }));
  }, [user]);

  const signIn = useCallback(async (email, password) => {
    const [{ supabase }] = await load();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(/invalid/i.test(error.message) ? 'Incorrect email or password' : error.message);
  }, []);
  const signOut = useCallback(async () => {
    const [{ supabase }] = await load();
    await supabase.auth.signOut();
  }, []);
  const listDecks = useCallback(async () => (await load())[1].listDecks(), []);
  const getDeck = useCallback(async (id) => (await load())[1].getDeck(id), []);
  const ask = useCallback(async (body) => (await load())[1].postJson('/api/demo/assist', body), []);

  return { ready, user, paid: Boolean(status?.calls), status, signIn, signOut, listDecks, getDeck, ask };
}
