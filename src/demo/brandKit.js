// The presenter's own brand (website, product logo, colors), kept once per
// member instead of once per deck. It lives in the member's auth metadata so it
// follows them across devices, with a local copy so the studio has it on the
// first paint. New decks start from it, and the logo image is warmed in the
// browser cache long before the connections slide needs it.
import { supabase } from '../supabase';
import { postJson } from './api';

const LOCAL = 'bell-demo-brand';
const EMPTY = { website: '', logo: '', brandColors: [], product: '' };

// Free mail domains say nothing about where someone works.
const FREE_MAIL = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|proton|protonmail|pm|gmx|mail|zoho|yandex|fastmail|hey|tutanota|duck)\./i;

const clean = (k) => ({
  website: typeof k?.website === 'string' ? k.website.trim().slice(0, 300) : '',
  logo: typeof k?.logo === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(k.logo) && k.logo.length <= 500 ? k.logo : '',
  brandColors: Array.isArray(k?.brandColors) ? k.brandColors.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 4) : [],
  product: typeof k?.product === 'string' ? k.product.slice(0, 2000) : '',
});
const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

export function cachedBrandKit() {
  try { return clean(JSON.parse(localStorage.getItem(LOCAL) || 'null') || EMPTY); } catch { return { ...EMPTY }; }
}
const cache = (kit) => { try { localStorage.setItem(LOCAL, JSON.stringify(kit)); } catch { /* storage blocked */ } };

// Browsers fetch and decode the logo now, so the slide shows it at once.
export function warmLogo(url) {
  if (!url || typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
}

export function websiteFromEmail(email) {
  const domain = String(email || '').split('@')[1]?.toLowerCase().trim();
  if (!domain || FREE_MAIL.test(domain) || !domain.includes('.')) return '';
  return domain;
}

async function saveRemote(kit) {
  const { data } = await supabase.auth.getUser();
  if (!data?.user) return;
  if (same(data.user.user_metadata?.bell_brand, kit)) return;
  await supabase.auth.updateUser({ data: { bell_brand: kit } });
}

export async function saveBrandKit(next) {
  const kit = clean(next);
  if (same(cachedBrandKit(), kit)) return kit;
  cache(kit);
  warmLogo(kit.logo);
  try { await saveRemote(kit); } catch { /* the local copy still works */ }
  return kit;
}

// Account copy first, then the local one; with neither, a business email's
// domain stands in for the website and its logo and colors are looked up.
export async function loadBrandKit({ email } = {}) {
  let kit = cachedBrandKit();
  try {
    const { data } = await supabase.auth.getUser();
    const remote = data?.user?.user_metadata?.bell_brand;
    if (remote) { kit = clean(remote); cache(kit); }
  } catch { /* offline: keep the local copy */ }
  // no brand of their own yet: the team's, when it shares one
  if (!kit.website && !kit.logo) {
    const shared = await postJson('/api/team', { action: 'get' }).then((t) => t.team?.brand).catch(() => null);
    if (shared) { kit = clean(shared); cache(kit); }
  }
  if (!kit.website) {
    const guess = websiteFromEmail(email);
    if (guess) kit = { ...kit, website: guess };
  }
  if (kit.website && !kit.logo) {
    try {
      const { logo, colors } = await postJson('/api/demo/brand', { website: kit.website });
      kit = { ...kit, logo: logo || '', brandColors: kit.brandColors.length ? kit.brandColors : (colors || []) };
      if (kit.logo || kit.brandColors.length) kit = await saveBrandKit(kit);
    } catch { /* site unreadable; the member can set it by hand */ }
  }
  warmLogo(kit.logo);
  return kit;
}
