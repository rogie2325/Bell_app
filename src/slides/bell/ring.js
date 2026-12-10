// Ringing the bell. One small bus between the 3D bell on a slide and the call:
// a click rings it here at once ("local"), LiveLayer passes that on, and a ring
// from someone else comes back in as "remote". With no call it just rings.
const subs = new Set();
let last = 0;

export const onRing = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const ringRemote = () => subs.forEach((fn) => fn({ local: false }));
export function ringLocal() {
  const now = performance.now();
  if (now - last < 250) return; // a frantic clicker still rings four times a second at most
  last = now;
  subs.forEach((fn) => fn({ local: true }));
}

// The website's own chime. Loaded ahead so the first ring is on time.
let chime = null;
export function loadChime() {
  if (chime || typeof Audio === 'undefined') return;
  chime = new Audio('/landing/bell-ring.mp3');
  chime.preload = 'auto';
  chime.volume = 0.5;
}
export function playChime() {
  try {
    loadChime();
    chime.currentTime = 0;
    chime.play()?.catch(() => {});
  } catch { /* no audio: the bell still swings */ }
}
