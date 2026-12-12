// A live room for one presentation: a broadcast-only Supabase Realtime
// channel named by a random id. The presenter's panel sends the public deck
// and where they are; stages and viewer links listen, ask to catch up when
// they join, and pass bell rings around. Nothing is stored.
export const newRoomId = () => crypto.randomUUID();
export const isRoomId = (id) => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export const viewerLink = (id) => `${window.location.origin}/apps/view/${id}`;

// Handlers go on before subscribing, so nothing sent right after joining is missed.
export async function joinRoom(id, handlers) {
  if (!isRoomId(id)) throw new Error('room');
  const { supabase } = await import('../supabase');
  const ch = supabase.channel(`bell-meet-${id}`, { config: { broadcast: { self: false } } });
  Object.entries(handlers).forEach(([event, fn]) => ch.on('broadcast', { event }, ({ payload }) => fn(payload)));
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), 10000);
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') { clearTimeout(t); resolve(); }
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(t); reject(new Error(status)); }
    });
  });
  return {
    send: (event, payload = {}) => ch.send({ type: 'broadcast', event, payload }).catch(() => {}),
    leave: () => supabase.removeChannel(ch),
  };
}

// The presenter's end: keeps the latest message and answers anyone catching up.
export function hostRoom(id, { onRing } = {}) {
  let last = null;
  let room = null;
  const ready = joinRoom(id, {
    ask: () => { if (last) room?.send('msg', last); },
    ring: () => onRing?.(),
  }).then((r) => { room = r; if (last) r.send('msg', last); return r; }).catch(() => null);
  return {
    id,
    ready,
    post(msg) { last = msg; room?.send('msg', msg); },
    ring() { room?.send('ring'); },
    leave() { ready.then((r) => r?.leave()); },
  };
}
