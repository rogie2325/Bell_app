// Google Meet add-on: the panel is the side panel. "Show to everyone" starts
// an activity whose main stage is the demo. The presenter's own side panel
// and stage talk through frame messages. Everyone else in the activity gets
// the deck and state through a Supabase Realtime room named in the activity's
// starting data (Meet's own co-doing sync isn't available to add-ons). Every
// stage passes what it receives through readMessage, so only the public deck
// is shown.
export const MEET_PROJECT = import.meta.env.VITE_MEET_CLOUD_PROJECT_NUMBER || '695206497863';

// Meet adds meet_sdk to the add-on's URL; without it we are in a normal browser.
export const inMeet = () => new URLSearchParams(window.location.search).has('meet_sdk');

const ASK = 'bell:ask';

async function session() {
  const { meet } = await import('@googleworkspace/meet-addons/meet.addons');
  return meet.addon.createAddonSession({ cloudProjectNumber: MEET_PROJECT });
}

const roomOf = async (client) => {
  try {
    const id = JSON.parse((await client.getActivityStartingState())?.additionalData || '{}').room;
    return typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id) ? id : null;
  } catch { return null; }
};

// A broadcast-only Realtime channel; handlers go on before subscribing.
async function joinRoom(id, handlers) {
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
    send: (event, payload) => ch.send({ type: 'broadcast', event, payload }).catch(() => {}),
    leave: () => supabase.removeChannel(ch),
  };
}

export async function meetPanel() {
  const s = await session();
  const client = await s.createSidePanelClient();
  let last = null;
  let room = null;
  const toStage = (msg) => client.notifyMainStage(JSON.stringify(msg)).catch(() => {});
  const send = (msg) => { toStage(msg); room?.send('msg', msg); };
  // A stage that just loaded asks for where things are.
  client.on('frameToFrameMessage', (m) => { if (m?.payload === ASK && last) toStage(last); });
  const open = async (id) => {
    room?.leave();
    room = null;
    try { room = await joinRoom(id, { ask: () => { if (last) room?.send('msg', last); } }); } catch { room = null; }
    if (last) send(last);
  };
  // The panel reloaded during a running activity: rejoin its room.
  const running = await roomOf(client);
  if (running) open(running);
  return {
    // Activity data must stay under 4,096 characters, so it only names the room.
    async showToEveryone(msg) {
      last = msg;
      const id = crypto.randomUUID();
      await client.startActivity({ mainStageUrl: `${window.location.origin}/apps/meet/stage`, additionalData: JSON.stringify({ title: msg.deck.title, room: id }) });
      await open(id);
    },
    async stop() {
      room?.leave();
      room = null;
      await client.endActivity().catch(() => {});
    },
    post(msg) { last = msg; send(msg); },
  };
}

export async function meetStage(fn) {
  const s = await session();
  const client = await s.createMainStageClient();
  client.on('frameToFrameMessage', (m) => {
    if (!m?.payload || m.payload === ASK) return;
    try { fn(JSON.parse(m.payload)); } catch { /* ignore malformed */ }
  });
  // On the presenter's screen the side panel answers right away.
  client.notifySidePanel(ASK).catch(() => {});
  const id = await roomOf(client);
  if (!id) return;
  const room = await joinRoom(id, { msg: (payload) => fn(payload) }).catch(() => null);
  room?.send('ask', {});
}
