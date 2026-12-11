// The presentation state the panel sends to the stage: which cue, and whether
// it is on screen. Kept tiny so it fits every platform's message limits
// (Zoom postMessage under 512 KB, Meet frame messages under 1M characters,
// Meet activity data under 4,096 characters).
export const START = { index: 0, mode: 'talk', free: true };

export function clean(raw, count) {
  const index = Number.isInteger(raw?.index) ? Math.max(0, Math.min(count - 1, raw.index)) : 0;
  return { index, mode: raw?.mode === 'present' ? 'present' : 'talk', free: raw?.free !== false };
}

// In one browser: the preview page and a pop-out stage window. Same window
// listeners get the message directly; other windows through BroadcastChannel.
export function localBus(name = 'bell-apps') {
  const here = new Set();
  const ch = typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null;
  if (ch) ch.onmessage = (e) => here.forEach((fn) => fn(e.data));
  return {
    post(state) {
      here.forEach((fn) => fn(state));
      ch?.postMessage(state);
    },
    subscribe(fn) {
      here.add(fn);
      return () => here.delete(fn);
    },
    close() { ch?.close(); here.clear(); },
  };
}
