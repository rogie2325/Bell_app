// Google Meet add-on: the panel is the side panel. "Show to everyone" starts
// an activity whose main stage is the demo. The presenter's own side panel
// and stage talk through frame messages; everyone else in the activity gets
// the state through Meet's co-doing broadcast.
export const MEET_PROJECT = import.meta.env.VITE_MEET_CLOUD_PROJECT_NUMBER || '';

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
    async showToEveryone(state) {
      await client.startActivity({ mainStageUrl: `${window.location.origin}/apps/meet/stage`, additionalData: JSON.stringify(state) });
      onStage = true;
    },
    async stop() {
      onStage = false;
      await client.endActivity().catch(() => {});
    },
    post(state) {
      if (onStage) client.notifyMainStage(JSON.stringify(state)).catch(() => {});
    },
  };
}

export async function meetStage(fn) {
  const s = await session();
  const client = await s.createMainStageClient();
  const start = await client.getActivityStartingState().catch(() => null);
  if (start?.additionalData) { try { fn(JSON.parse(start.additionalData)); } catch { /* ignore */ } }
  // Everyone in the activity: the presenter's stage relays panel updates to the rest.
  const coDoing = await s.createCoDoingClient({
    activityTitle: 'Bell demo',
    onCoDoingStateChanged: (st) => { try { fn(dec(st)); } catch { /* ignore */ } },
  });
  client.on('frameToFrameMessage', (m) => {
    try {
      const state = JSON.parse(m.payload);
      fn(state);
      coDoing.broadcastStateUpdate(enc(state));
    } catch { /* ignore malformed */ }
  });
}
