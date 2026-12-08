// Small sounds for the going live moment, made with WebAudio (no files, no network)
// plus the announcer clip from public/. Every call is fire and forget: if the
// browser blocks audio, or there is no WebAudio at all, nothing throws and the
// visuals carry on without sound.

export const VOICE_URL = '/sounds/you-are-live.mp3';

let ctx = null;
// One context for the whole app. Browsers only let it run after a gesture, so
// it is created (or resumed) on the first pointer or key press anywhere.
function audioCtx() {
  if (ctx) return ctx;
  try {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function wake() {
  const c = audioCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  return c;
}

if (typeof window !== 'undefined') {
  const prime = () => {
    wake();
    window.removeEventListener('pointerdown', prime, true);
    window.removeEventListener('keydown', prime, true);
  };
  window.addEventListener('pointerdown', prime, true);
  window.addEventListener('keydown', prime, true);
}

let voiceBytes = null; // Promise<ArrayBuffer | null>
let voiceBuffer = null; // Promise<AudioBuffer | null>

// Fetch the clip early (and decode it once a context exists) so it starts on the beat.
export function preloadVoice() {
  try {
    if (!voiceBytes) {
      voiceBytes = fetch(VOICE_URL).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    }
    // decode only once a context exists; creating one here, before any gesture,
    // would only earn a console warning
    const c = ctx;
    if (c && !voiceBuffer) {
      voiceBuffer = voiceBytes
        .then((bytes) => (bytes ? new Promise((res) => { c.decodeAudioData(bytes.slice(0), res, () => res(null)); }) : null))
        .catch(() => null);
    }
  } catch {
    // no sound is fine
  }
  return voiceBuffer || voiceBytes;
}

// Play the announcer. Resolves to a handle { time(), stop() } once playback has
// started (time() is seconds into the clip), or null when audio is unavailable.
// Never rejects.
export async function playVoice(volume = 0.9) {
  try {
    const c = audioCtx();
    if (c && c.state !== 'running') {
      await Promise.race([c.resume().catch(() => {}), new Promise((res) => { setTimeout(res, 150); })]);
    }
    preloadVoice();
    const buf = voiceBuffer ? await voiceBuffer : null;
    if (c && buf && c.state === 'running') {
      const src = c.createBufferSource();
      const gain = c.createGain();
      gain.gain.value = volume;
      src.buffer = buf;
      src.connect(gain).connect(c.destination);
      const lag = c.outputLatency || c.baseLatency || 0;
      const t0 = c.currentTime;
      src.start(t0);
      return {
        time: () => Math.max(0, c.currentTime - t0 - lag),
        stop: () => { try { src.stop(); } catch { /* already stopped */ } },
      };
    }
    // no WebAudio (or it is still locked): fall back to a plain audio element
    const el = new Audio(VOICE_URL);
    el.preload = 'auto';
    el.volume = volume;
    await el.play();
    return {
      time: () => el.currentTime,
      stop: () => { try { el.pause(); } catch { /* gone */ } },
    };
  } catch {
    return null;
  }
}

// A rocket whoosh: white noise through a band-pass that sweeps up and back down.
export function whoosh(volume = 0.3, duration = 1.3) {
  try {
    const c = wake();
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    const len = Math.ceil(c.sampleRate * duration);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.1;
    band.frequency.setValueAtTime(260, t);
    band.frequency.exponentialRampToValueAtTime(2600, t + duration * 0.55);
    band.frequency.exponentialRampToValueAtTime(700, t + duration);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + duration * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    // a slow left to right pan follows the rocket across the screen
    let tail = gain;
    if (c.createStereoPanner) {
      const pan = c.createStereoPanner();
      pan.pan.setValueAtTime(-0.7, t);
      pan.pan.linearRampToValueAtTime(0.7, t + duration);
      gain.connect(pan);
      tail = pan;
    }
    src.connect(band).connect(gain);
    tail.connect(c.destination);
    src.start(t);
    src.stop(t + duration + 0.05);
  } catch {
    // no sound is fine
  }
}

// A bright bell chime: a few sine partials, each decaying on its own.
export function chime(volume = 0.32) {
  try {
    const c = wake();
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    const out = c.createGain();
    out.gain.value = volume;
    out.connect(c.destination);
    [
      { f: 1318.5, a: 1, d: 1.6 }, // E6
      { f: 1975.5, a: 0.55, d: 1.1 }, // B6
      { f: 2637, a: 0.3, d: 0.7 }, // E7
      { f: 3951, a: 0.12, d: 0.35 }, // shimmer
    ].forEach(({ f, a, d }) => {
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(a, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + d + 0.05);
    });
  } catch {
    // no sound is fine
  }
}
