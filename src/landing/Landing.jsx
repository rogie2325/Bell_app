// The public landing at "/". It renders outside AuthProvider, so it never
// waits on Supabase. "The page runs like a call": build, go live, present,
// they vote, they book, read the results.
import React, { useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import '../demo/tokens.css';
import './fonts.css';
import './landing.css';
import './fx.css';
import Nav from './Nav';
import Hero from './Hero';
import LiveSplit from './LiveSplit';
import Story from './Story';
import VoiceDemo from './VoiceDemo';
import RoomCards from './RoomCards';
import Results from './Results';
import Tour from './Tour';
import { Soon, Closing, Footer } from './Dusk';
import { useSignedIn } from './session';
import { preloadDemo } from '../preloadDemo';
import { ScrollTrigger, splitHover } from './anim';

const TITLE = 'Bell Live | Sales demos your prospect can vote and book in';

// Supabase auth links that still point at "/" (sent before the redirect fix,
// or a Site URL fallback) go to /demo with their tokens intact. Legacy guest
// links "/?room=X&invite=Y" open the room.
function forwardTarget() {
  const { search, hash } = window.location;
  if (/(^|[#&])(access_token|refresh_token|error_description|type=(recovery|signup|magiclink|invite))/.test(hash.slice(1)) || /[?&](code|error_description)=/.test(search)) {
    return { pathname: '/demo', search, hash };
  }
  const p = new URLSearchParams(search);
  if (p.get('room') && p.get('invite')) {
    return `/demo/room/${encodeURIComponent(p.get('room'))}?invite=${encodeURIComponent(p.get('invite'))}`;
  }
  return null;
}

function Page() {
  const signedIn = useSignedIn();
  const navMark = useRef(null);

  useEffect(() => {
    document.title = TITLE;
    const html = document.documentElement;
    html.classList.add('is-landing');
    // layout settles once the fonts are in: measure the scroll effects again
    let alive = true;
    document.fonts?.ready?.then(() => { if (alive) ScrollTrigger.refresh(); });
    // warm the app chunk when the browser is idle, once the visitor has started
    // scrolling (the chunk shares the slide code, which requests the slide fonts)
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 2500));
    const cancel = window.cancelIdleCallback || clearTimeout;
    let id = null;
    const onScroll = () => {
      window.removeEventListener('scroll', onScroll);
      id = idle(() => { preloadDemo().catch(() => {}); }, { timeout: 6000 });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // headings answer the pointer (the ones with their own line split wire it themselves)
    const offs = [
      ...[...document.querySelectorAll('.lp .lp-h2:not(.sn-h2), .lp .rc-title')].map((el) => splitHover(el)),
      ...[...document.querySelectorAll('.lp .h1-in:not(.h1-grad)')].map((el) => splitHover(el, { aria: 'none' })),
    ];
    return () => { offs.forEach((off) => off()); alive = false; html.classList.remove('is-landing'); window.removeEventListener('scroll', onScroll); if (id !== null) cancel(id); };
  }, []);

  return (
    <div className="lp">
      <a className="lp-skip" href="#content">Skip to content</a>
      <Nav ref={navMark} signedIn={signedIn} />
      <main id="content" tabIndex={-1}>
        <Hero signedIn={signedIn} />
        <LiveSplit />
        <Story navMark={navMark} />
        <VoiceDemo />
        <RoomCards />
        <Results />
        <div className="dusk-fade" aria-hidden="true" />
        <Tour />
        <Soon />
        <Closing signedIn={signedIn} />
      </main>
      <Footer signedIn={signedIn} />
    </div>
  );
}

export default function Landing() {
  const target = forwardTarget();
  if (target) return <Navigate to={target} replace />;
  return <Page />;
}
