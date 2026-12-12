// What the panel sends to the stage: the public deck (never notes) and where
// the presenter is in it. Always sent whole, so a stage that joins late or
// misses a message still ends up with everything.
import { sanitizeDeck } from '../presentation/publicDeck';

export const START = { index: 0, mode: 'talk', free: true };

export function cleanState(raw, count) {
  const index = Number.isInteger(raw?.index) ? Math.max(0, Math.min(Math.max(0, count - 1), raw.index)) : 0;
  return { index, mode: raw?.mode === 'present' ? 'present' : 'talk', free: raw?.free !== false };
}

// Anything a stage receives goes through the same limits as a Bell guest.
export function readMessage(msg) {
  if (!msg || typeof msg !== 'object' || !msg.deck) return null;
  const deck = sanitizeDeck(msg.deck);
  if (!deck.cues.length) return null;
  return { deck, state: cleanState(msg.state, deck.cues.length) };
}

// In one browser: the preview page and a pop-out stage window. Same window
// listeners get the message directly; other windows through BroadcastChannel.
export function localBus(name = 'bell-apps') {
  const here = new Set();
  const ch = typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null;
  if (ch) ch.onmessage = (e) => here.forEach((fn) => fn(e.data));
  return {
    post(msg) {
      here.forEach((fn) => fn(msg));
      ch?.postMessage(msg);
    },
    subscribe(fn) {
      here.add(fn);
      return () => here.delete(fn);
    },
    close() { ch?.close(); here.clear(); },
  };
}
