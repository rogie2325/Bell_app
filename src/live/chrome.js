// Live is always dark: paint the page behind it and the phone's browser bars
// dark too, so no white strips show above or below on iPhone. Put back as it
// was when Live closes.
import { useEffect } from 'react';

const DARK = '#0b0c14';

export function useLiveChrome() {
  useEffect(() => {
    const html = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const vp = document.querySelector('meta[name="viewport"]');
    const wasVp = vp?.getAttribute('content');
    // reach under the notch and home bar; live.css pads by the safe areas
    if (vp && wasVp && !/viewport-fit/.test(wasVp)) vp.setAttribute('content', `${wasVp}, viewport-fit=cover`);
    const was = { html: html.style.background, body: document.body.style.background, scheme: html.style.colorScheme, meta: meta?.getAttribute('content') };
    html.style.background = DARK;
    document.body.style.background = DARK;
    html.style.colorScheme = 'dark';
    meta?.setAttribute('content', DARK);
    return () => {
      html.style.background = was.html;
      document.body.style.background = was.body;
      html.style.colorScheme = was.scheme;
      if (meta && was.meta) meta.setAttribute('content', was.meta);
      if (vp && wasVp) vp.setAttribute('content', wasVp);
    };
  }, []);
}
