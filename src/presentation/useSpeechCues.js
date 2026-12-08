import { useEffect, useRef, useState } from 'react';

// Listens to the presenter's mic (Chrome / Edge Web Speech API). Keeps a rolling
// transcript for the assistant and, when matching is on, fires onMatch when any
// of `keywords` is heard. Runs on the presenter's machine only.
const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9%\s]/g, ' ').replace(/\s+/g, ' ').trim();
const MAX_LINES = 60;

export function useSpeechCues({ enabled, keywords, onMatch, matching = true }) {
  const [status, setStatus] = useState('off');
  const [heard, setHeard] = useState('');
  const linesRef = useRef([]);
  const kwRef = useRef(keywords);
  const matchRef = useRef(onMatch);
  const matchingRef = useRef(matching);
  kwRef.current = keywords;
  matchRef.current = onMatch;
  matchingRef.current = matching;

  useEffect(() => {
    if (!enabled) {
      setStatus('off');
      setHeard('');
      return undefined;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setStatus('unsupported');
      return undefined;
    }
    let stopped = false;
    let consumed = 0;
    let cooldownUntil = 0;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onstart = () => setStatus('listening');
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          const line = e.results[i][0].transcript.trim();
          if (line) linesRef.current = [...linesRef.current, line].slice(-MAX_LINES);
        }
      }
      let text = '';
      for (let i = consumed; i < e.results.length; i++) text += ` ${e.results[i][0].transcript}`;
      const norm = normalize(text);
      setHeard(norm.slice(-90));
      if (!matchingRef.current || performance.now() < cooldownUntil) return;
      const hit = (kwRef.current || []).some((k) => k && norm.includes(normalize(k)));
      if (hit) {
        consumed = e.results.length;
        cooldownUntil = performance.now() + 2000;
        matchRef.current?.();
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        stopped = true;
        setStatus('blocked');
      }
    };
    rec.onend = () => {
      if (stopped) return;
      consumed = 0;
      try { rec.start(); } catch { /* already restarting */ }
    };
    try { rec.start(); } catch { setStatus('error'); }

    return () => {
      stopped = true;
      rec.onend = null;
      rec.abort();
    };
  }, [enabled]);

  return { status, heard, transcript: () => linesRef.current.join('\n') };
}
