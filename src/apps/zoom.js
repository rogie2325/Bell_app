// Zoom Apps: the panel runs in the meeting side panel (inMeeting). "Show on
// camera" opens a second copy of the app in Camera Mode (inCamera), which Zoom
// turns into the presenter's video, so prospects see the demo with no install.
// The two copies talk through connect/postMessage.
const CAPS = [
  'getRunningContext', 'getMeetingContext', 'getUserContext', 'onRunningContextChange',
  'runRenderingContext', 'closeRenderingContext', 'drawWebView', 'clearWebView', 'drawParticipant', 'clearParticipant',
  'connect', 'onConnect', 'postMessage', 'onMessage',
  'sendAppInvitationToAllParticipants', 'showNotification',
];

let started = null;

// Resolves to null outside Zoom (the config call times out in a normal browser).
export function startZoom() {
  if (!started) {
    started = import('@zoom/appssdk')
      .then(async ({ default: sdk }) => {
        const cfg = await sdk.config({ version: '0.16', capabilities: CAPS, timeout: 3000 });
        return { sdk, context: cfg.runningContext, target: cfg.media?.renderTarget || null };
      })
      .catch(() => null);
  }
  return started;
}

// Side panel side: open the camera copy, then keep it in sync.
export function zoomPanelBus(sdk) {
  let connected = false;
  let last = null;
  const send = (msg) => sdk.postMessage({ type: 'bell', msg }).catch(() => {});
  sdk.onConnect(() => { connected = true; if (last) send(last); });
  return {
    async showOnCamera() {
      try {
        await sdk.runRenderingContext({ view: 'camera' });
      } catch (e) {
        // Zoom still holds the last camera copy (stop and show in quick
        // succession): close it, give Zoom a moment, then open a fresh one.
        if (!/already/i.test(String(e?.message || e))) throw e;
        await sdk.closeRenderingContext().catch(() => {});
        await new Promise((r) => setTimeout(r, 800));
        await sdk.runRenderingContext({ view: 'camera' });
      }
      await sdk.connect().catch(() => {});
    },
    async stopCamera() {
      connected = false;
      await sdk.closeRenderingContext().catch(() => {});
    },
    post(msg) {
      last = msg;
      if (connected) send(msg);
    },
  };
}

// Camera side: draw this page as the video, the presenter in a corner bubble.
export async function zoomCameraSetup(sdk, target) {
  const w = target?.width || 1280;
  const h = target?.height || 720;
  await sdk.drawWebView({ webviewId: 'camera', x: 0, y: 0, width: w, height: h, zIndex: 1 }).catch(() => {});
  const me = await sdk.getUserContext().catch(() => null);
  if (me?.participantUUID) {
    const size = Math.round(h * 0.28);
    await sdk.drawParticipant({ participantUUID: me.participantUUID, x: w - size - 24, y: h - size - 24, width: size, height: size, zIndex: 2, cutout: 'circle' }).catch(() => {});
  }
  await sdk.connect().catch(() => {});
}

export function zoomCameraListen(sdk, fn) {
  sdk.onMessage((e) => {
    try {
      const msg = typeof e?.payload === 'string' ? JSON.parse(e.payload) : e?.payload;
      if (msg?.type === 'bell') fn(msg.msg);
    } catch { /* ignore malformed */ }
  });
}
