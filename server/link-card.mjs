// The picture and words a guest link shows when it is pasted into WhatsApp,
// Messages, Slack and so on. Only link-preview robots are sent here (see
// vercel.json); people always get the app itself.
//
// The words come from the signed part of the link (who is inviting, the deck,
// the guest), so nobody can make bell-live.app show text of their own.
import fs from 'node:fs';
import { bellConfig, readInviteCard } from './bell-token-core.mjs';

const ORIGIN = 'https://bell-live.app';
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const first = (name) => String(name || '').trim().split(/\s+/)[0] || '';

export function cardWords(card) {
  const host = card?.host || '';
  const guest = first(card?.guest);
  return {
    title: host ? `${first(host)} invited you: ${card.title || 'a live call'}` : 'You are invited to a Bell Live call',
    text: `${guest ? `${guest}, tap` : 'Tap'} to join. It opens in your browser, no account needed.`,
  };
}

export function linkPage(url, cfg = bellConfig()) {
  const u = new URL(url, ORIGIN);
  const room = u.searchParams.get('room') || '';
  const invite = u.searchParams.get('invite') || '';
  const card = readInviteCard(cfg.inviteSecret, room, invite);
  const { title, text } = cardWords(card);
  const image = card ? `${ORIGIN}/api/link-image?room=${encodeURIComponent(room)}&invite=${encodeURIComponent(invite)}` : `${ORIGIN}/og.png`;
  const meta = [['og:type', 'website'], ['og:site_name', 'Bell Live'], ['og:title', title], ['og:description', text], ['og:image', image], ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', title]];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><meta name="robots" content="noindex"><meta name="description" content="${esc(text)}">${meta.map(([p, c]) => `<meta property="${p}" content="${esc(c)}">`).join('')}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(text)}"><meta name="twitter:image" content="${esc(image)}"></head><body><h1>${esc(title)}</h1><p>${esc(text)}</p></body></html>`;
}

// ---------- the picture ----------
const font = (file) => fs.readFileSync(new URL(`./fonts/${file}`, import.meta.url));
let fonts;
const loadFonts = () => (fonts ??= [
  { name: 'Inter', data: font('inter-latin-500-normal.woff'), weight: 500, style: 'normal' },
  { name: 'Inter', data: font('inter-latin-600-normal.woff'), weight: 600, style: 'normal' },
  { name: 'Serif', data: font('instrument-serif-latin-400-normal.woff'), weight: 400, style: 'normal' },
]);
const el = (type, style, children, props = {}) => ({ type, props: { style: type === 'div' ? { display: 'flex', ...style } : style, ...props, ...(children === undefined ? {} : { children }) } });
const BELL = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs><linearGradient id="g" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#7C3AED"/><stop offset="1" stop-color="#06B6D4"/></linearGradient></defs><path d="M12 1.800a6.400 6.400 0 0 0-6.400 6.400c0 6.800-2.900 8.900-2.900 8.900h18.600s-2.900-2.100-2.900-8.900A6.400 6.400 0 0 0 12 1.800Z" fill="url(#g)"/><path d="M9.600 19.200a2.600 2.600 0 0 0 4.800 0Z" fill="url(#g)"/></svg>').toString('base64')}`;

export async function linkImage(url, cfg = bellConfig()) {
  const u = new URL(url, ORIGIN);
  const card = readInviteCard(cfg.inviteSecret, u.searchParams.get('room') || '', u.searchParams.get('invite') || '');
  if (!card) return null;
  const [{ default: satori }, { Resvg }] = await Promise.all([import('satori'), import('@resvg/resvg-js')]);
  const title = card.title || 'A live call';
  const size = title.length > 70 ? 62 : title.length > 44 ? 76 : title.length > 24 ? 94 : 118;
  const guest = first(card.guest);
  const tree = el('div', { width: 1200, height: 630, boxSizing: 'border-box', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', color: '#12142a', fontFamily: 'Inter', backgroundColor: '#f8f8fe', backgroundImage: 'radial-gradient(circle at 92% 0%, rgba(124,58,237,0.28), rgba(124,58,237,0) 48%), radial-gradient(circle at 0% 100%, rgba(6,182,212,0.28), rgba(6,182,212,0) 46%)' }, [
    el('div', { justifyContent: 'space-between', alignItems: 'center' }, [
      el('div', { padding: '14px 30px', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.85)', color: '#6d28d9', fontSize: 32, fontWeight: 600 }, guest ? `${guest}, you're invited` : "You're invited"),
      el('img', { width: 104, height: 104 }, undefined, { src: BELL, width: 104, height: 104 }),
    ]),
    el('div', { fontFamily: 'Serif', fontSize: size, lineHeight: 1.04, letterSpacing: '-0.02em', maxWidth: 1040 }, title),
    el('div', { justifyContent: 'space-between', alignItems: 'center' }, [
      el('div', { flexDirection: 'column' }, [
        el('div', { fontSize: 38, fontWeight: 600 }, `with ${card.host}`),
        el('div', { fontSize: 28, fontWeight: 500, color: '#4b5072', marginTop: 6 }, 'Live on Bell, bell-live.app'),
      ]),
      el('div', { padding: '20px 40px', borderRadius: 999, color: '#ffffff', fontSize: 32, fontWeight: 600, backgroundImage: 'linear-gradient(100deg, #7c3aed, #0891b2)' }, 'Join the call'),
    ]),
  ]);
  const svg = await satori(tree, { width: 1200, height: 630, fonts: loadFonts() });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}
