// Pulls a company's brand colors from its website: theme-color, CSS custom
// properties, and the most used saturated colors in its CSS. Guards against
// fetching private or internal addresses, since the URL comes from a user.
import dns from 'node:dns/promises';
import net from 'node:net';
import { bearer, memberFromJwt } from './bell-token-core.mjs';

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 6000;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:');
}

async function assertPublic(url) {
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Enter a website address, like example.com');
  if (url.port && !['80', '443'].includes(url.port)) throw new Error("That website address can't be read. Try the main address, like example.com");
  const addrs = await dns.lookup(url.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('That address is not reachable');
}

async function fetchText(rawUrl, depth = 0) {
  const url = new URL(rawUrl);
  await assertPublic(url);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { redirect: 'manual', signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BellDemo/1.0)', Accept: 'text/html,text/css,*/*' } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location') && depth < 3) {
      return fetchText(new URL(res.headers.get('location'), url).toString(), depth + 1);
    }
    if (!res.ok) throw new Error("That website didn't load. Check the address and try again.");
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) { ctrl.abort(); break; }
      chunks.push(value);
    }
    return { text: Buffer.concat(chunks).toString('utf8'), finalUrl: url };
  } finally {
    clearTimeout(t);
  }
}

// ---------- color scoring ----------

const hexToRgb = (h) => {
  let x = h.replace('#', '').toLowerCase();
  if (x.length === 3) x = x.split('').map((c) => c + c).join('');
  if (x.length === 8) x = x.slice(0, 6);
  if (!/^[0-9a-f]{6}$/.test(x)) return null;
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
};
const toHex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const hsl = ([r, g, b]) => {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s, l };
};
const distinct = (a, b) => {
  const x = hsl(a);
  const y = hsl(b);
  const dh = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h));
  return dh > 22 || Math.abs(x.l - y.l) > 0.25;
};

function rankColors(sources) {
  const score = new Map();
  const add = (raw, weight) => {
    const rgb = raw.startsWith('#') ? hexToRgb(raw) : null;
    if (!rgb) return;
    const { s, l } = hsl(rgb);
    if (s < 0.28 || l < 0.12 || l > 0.9) return; // skip greys, near black, near white
    const hex = toHex(rgb);
    score.set(hex, (score.get(hex) || 0) + weight * (0.6 + s));
  };
  for (const { text, weight } of sources) {
    for (const m of text.matchAll(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) add(m[0], weight);
    for (const m of text.matchAll(/rgba?\(\s*(\d{1,3})[ ,]+(\d{1,3})[ ,]+(\d{1,3})/g)) add(toHex([+m[1], +m[2], +m[3]]), weight);
  }
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const picked = [];
  for (const h of ranked) {
    if (picked.every((p) => distinct(hexToRgb(p), hexToRgb(h)))) picked.push(h);
    if (picked.length === 4) break;
  }
  return picked;
}

// Best square logo the site publishes: apple-touch-icon, then the largest icon link, then /favicon.ico.
function findLogo(html, base) {
  const links = [...html.matchAll(/<link[^>]+>/gi)].map((m) => m[0]);
  const attr = (tag, name) => tag.match(new RegExp(`${name}=["']([^"']+)["']`, 'i'))?.[1];
  const apple = links.find((l) => /rel=["'][^"']*apple-touch-icon/i.test(l));
  const icons = links.filter((l) => /rel=["'][^"']*\bicon\b/i.test(l))
    .map((l) => ({ href: attr(l, 'href'), size: parseInt((attr(l, 'sizes') || '0').split('x')[0], 10) || 0 }))
    .sort((a, b) => b.size - a.size);
  const href = (apple && attr(apple, 'href')) || icons[0]?.href || '/favicon.ico';
  try {
    const u = new URL(href, base);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export async function brandColors(website) {
  return (await brandKit(website)).colors;
}

export async function brandKit(website) {
  const raw = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  const { text: html, finalUrl } = await fetchText(raw);
  const logo = findLogo(html, finalUrl);
  const sources = [];
  const theme = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']theme-color["']/i);
  if (theme) sources.push({ text: theme[1], weight: 40 });
  const vars = [...html.matchAll(/--[\w-]*(?:primary|brand|accent|main|theme)[\w-]*\s*:\s*([^;}{]+)/gi)].map((m) => m[1]).join(' ');
  if (vars) sources.push({ text: vars, weight: 12 });
  const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') + [...html.matchAll(/style=["']([^"']+)["']/gi)].map((m) => m[1]).join(' ');
  sources.push({ text: inline, weight: 1 });
  const sheets = [...html.matchAll(/<link[^>]+rel=["'][^"']*stylesheet[^"']*["'][^>]*>/gi)]
    .map((m) => m[0].match(/href=["']([^"']+)["']/i)?.[1]).filter(Boolean).slice(0, 3);
  for (const href of sheets) {
    try {
      const css = await fetchText(new URL(href, finalUrl).toString());
      const cssVars = [...css.text.matchAll(/--[\w-]*(?:primary|brand|accent|main|theme)[\w-]*\s*:\s*([^;}{]+)/gi)].map((m) => m[1]).join(' ');
      if (cssVars) sources.push({ text: cssVars, weight: 12 });
      sources.push({ text: css.text, weight: 1 });
    } catch { /* skip sheets we cannot reach */ }
  }
  return { colors: rankColors(sources), logo };
}

export async function handleBrand(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  const website = typeof body?.website === 'string' ? body.website.trim().slice(0, 300) : '';
  if (!website) return [400, { error: 'Add a website first' }];
  try {
    const { colors, logo } = await brandKit(website);
    if (!colors.length && !logo) return [404, { error: 'No brand colors found on that site' }];
    return [200, { colors, logo }];
  } catch (e) {
    return [400, { error: e.name === 'AbortError' ? 'That site took too long to respond' : e.message || 'Could not read that site' }];
  }
}
