// Google Meet add-on: the panel is the side panel. "Show to everyone" starts
// an activity whose main stage is the demo. The presenter's own side panel
// and stage talk through frame messages; everyone else in the activity gets
// the deck and state through Meet's co-doing broadcast. Every stage passes
// what it receives through readMessage, so only the public deck is shown.
export const MEET_PROJECT = import.meta.env.VITE_MEET_CLOUD_PROJECT_NUMBER || '695206497863';

// Meet adds meet_sdk to the add-on's URL; without it we are in a normal browser.
export const inMeet = () => new URLSearchParams(window.location.search).has('meet_sdk');

const enc = (state) => ({ bytes: new TextEncoder().encode(JSON.stringify(state)) });
const dec = (s) => JSON.parse(new TextDecoder().decode(s.bytes));

async function session() {
  const { meet } = await import('@googleworkspace/meet-addons/meet.addons');
  return meet.addon.createAddonSession({ cloudProjectNumber: MEET_PROJECT });
}

export async function meetPanel() {
  const s = await session();
  const client = await s.createSidePanelClient();
  let onStage = false;
  return {
    // The deck goes by frame message right after: activity data must stay under 4,096 characters.
    async showToEveryone(msg) {
      await client.startActivity({ mainStageUrl: `${window.location.origin}/apps/meet/stage`, additionalData: JSON.stringify({ title: msg.deck.title }) });
      onStage = true;
    },
    async stop() {
      onStage = false;
      await client.endActivity().catch(() => {});
    },
    post(msg) {
      if (onStage) client.notifyMainStage(JSON.stringify(msg)).catch(() => {});
    },
  };
}

export async function meetStage(fn) {
  const s = await session();
  const client = await s.createMainStageClient();
  // Everyone in the activity: the presenter's stage relays panel updates to the rest.
  const coDoing = await s.createCoDoingClient({
    activityTitle: 'Bell demo',
    onCoDoingStateChanged: (st) => { try { fn(dec(st)); } catch { /* ignore */ } },
  });
  client.on('frameToFrameMessage', (m) => {
    try {
      const msg = JSON.parse(m.payload);
      fn(msg);
      coDoing.broadcastStateUpdate(enc(msg));
    } catch { /* ignore malformed */ }
  });
}
