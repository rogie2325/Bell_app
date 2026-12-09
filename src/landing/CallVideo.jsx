// The real walkthrough recording. Sources are chosen in JS (theme and aspect),
// nothing loads until the first scroll or a tap, it never autoplays under
// reduced motion or Save-Data, and it has its own Pause and Sound controls.
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from '../demo/theme';
import { useMedia } from './useInView';
import { Q } from './anim';
import { SECONDS, saveData } from './media';


const CallVideo = forwardRef(function CallVideo({ frameRef }, ref) {
  const theme = useTheme();
  const wide = useMedia('(min-width: 600px)');
  const reduce = useMedia(Q.reduce);
  const manual = reduce || saveData(); // never autoplays: a big Play pill instead
  const video = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [started, setStarted] = useState(false); // manual mode: the Play pill was used
  const base = `/landing/call-${theme}-${wide ? 'wide' : 'tall'}`;
  const poster = `/landing/poster-${theme}-${wide ? 'wide' : 'tall'}.webp`;
  const want = useRef(false); // whether it should be playing once ready

  const start = useCallback((withSound) => {
    const v = video.current;
    if (!v) return;
    setLoaded(true);
    want.current = true;
    v.muted = !withSound;
    const p = v.play();
    if (p?.catch) p.catch(() => { setPlaying(false); });
  }, []);

  // swap the source on theme, aspect or sound change and keep the position
  const last = useRef(null);
  useEffect(() => {
    const v = video.current;
    if (!v || !loaded) return;
    const key = `${base}|${sound}`;
    if (last.current === key) return;
    const resume = last.current !== null;
    last.current = key;
    const t = v.currentTime || 0;
    const wasPlaying = want.current;
    v.load();
    if (resume && t) {
      const onMeta = () => { try { v.currentTime = t; } catch { /* not seekable yet */ } };
      v.addEventListener('loadedmetadata', onMeta, { once: true });
    }
    if (wasPlaying) { v.muted = !sound; v.play()?.catch(() => {}); }
  }, [base, sound, loaded]);

  useImperativeHandle(ref, () => ({
    load: () => setLoaded(true),
    manual,
    // muted autoplay, only when motion and data allow it
    autoplay: () => { if (!manual && !want.current) start(false); },
    pause: () => { want.current = false; video.current?.pause(); },
    playWithSound: () => {
      const v = video.current;
      if (!v) return;
      setStarted(true);
      setSound(true);
      setLoaded(true);
      want.current = true;
      // same gesture: unmute and restart from the beginning
      v.muted = false;
      try { v.currentTime = 0; } catch { /* metadata not loaded */ }
      v.play()?.catch(() => {});
    },
  }), [manual, start]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) { setStarted(true); start(sound); }
    else { want.current = false; v.pause(); }
  };
  const toggleSound = () => {
    const v = video.current;
    if (!v) return;
    if (!sound) {
      setSound(true);
      setStarted(true);
      want.current = true;
      setLoaded(true);
      v.muted = false;
      v.play()?.catch(() => {});
    } else {
      v.muted = true;
      setSound(false);
    }
  };

  return (
    <div ref={frameRef} className="vx-frame" data-manual={manual ? 'true' : undefined}>
      <div className="vx-media">
        <video ref={video} className="vx-video" poster={poster} playsInline loop muted preload="none"
          aria-label="Walkthrough of a real Bell call: building the deck in Studio, going live, presenting, the guest voting and booking, then Results. Spoken lines are subtitled in the video."
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}>
          {loaded && !sound && <source src={`${base}.webm`} type="video/webm" />}
          {loaded && <source src={`${base}.mp4`} type="video/mp4" />}
        </video>
      </div>
      {manual && !started && (
        <button type="button" className="vx-bigplay glass glass--chip" onClick={() => { setStarted(true); start(true); setSound(true); }}>
          <Play size={18} aria-hidden="true" /> Play the call, {SECONDS} seconds
        </button>
      )}
      <p className="vx-caption glass glass--chip vx-overlay">A real call in Bell, start to finish.</p>
      <div className="vx-controls vx-overlay">
        <button type="button" className="vx-ctl glass glass--chip" onClick={toggle} aria-label={playing ? 'Pause the video' : 'Play the video'}>
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
        <button type="button" className="vx-ctl glass glass--chip" onClick={toggleSound} aria-label={sound ? 'Mute' : 'Play with sound'}>
          {sound ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
});

export default CallVideo;
