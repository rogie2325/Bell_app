// Recorded calls, kept in each member's own account (private Supabase bucket).
//
//   POST /api/recordings  { action }
//     start {deckId, title, mime} -> { id, path, maxParts, maxBytes }
//     finish {id, seconds} | list | open {id} -> signed links | remove {id}
//
// Env: BELL_RECORDINGS_GB, how much all recordings together may take. It is low
// until the Supabase project is on a paid plan: a free project has about 1 GB in all.
import { createClient } from '@supabase/supabase-js';
import { accessFor } from './access.mjs';
import { bearer, memberFromJwt } from './bell-token-core.mjs';

const GB = 1024 ** 3;
export const RECORDING_GB = { limited: 0, trial: 1, plan: 10, admin: 50 };
const ALL_GB = () => Number(process.env.BELL_RECORDINGS_GB) || 0.6;
const PART_BYTES = 4.5 * 1024 * 1024; // about half a minute (demo/recorder.js)
const LONGEST = 480; // parts: four hours
const LEAST = 60 * 1024 * 1024; // not worth starting with less room than this
const BUCKET = 'recordings';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MIME = /^video\/(mp4|webm)(;codecs="?[a-z0-9.,\s]{1,60}"?)?$/i;
const need = ({ data, error }) => { if (error) throw error; return data; };

export async function handleRecordings(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return [503, { error: 'Recording isn’t set up yet.' }];
  const { user } = member;
  const db = createClient(cfg.supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const action = body?.action;
  try {
    const sizes = new Map((need(await db.rpc('recording_sizes', { p_owner: user.id })) || []).map((s) => [s.recording, s]));
    const used = [...sizes.values()].reduce((n, s) => n + Number(s.bytes), 0);

    if (action === 'start') {
      const { why, calls } = await accessFor(cfg, user, headers);
      if (!calls) return [402, { error: 'Live calls need a plan. Your presentations stay yours to open and edit.', code: 'plan_required' }];
      if (!MIME.test(body.mime || '')) return [400, { error: 'This browser can’t record calls' }];
      const everyone = (need(await db.rpc('recording_sizes', { p_owner: null })) || []).reduce((n, s) => n + Number(s.bytes), 0);
      const own = (RECORDING_GB[why] ?? RECORDING_GB.trial) * GB - used;
      const room = Math.min(own, ALL_GB() * GB - everyone);
      if (room < LEAST) return [409, { error: own < LEAST ? 'Your recordings are full. Delete one to make room.' : 'Recording is full for now. Please try again later.' }];
      // a recording left running by a closed tab ends here
      need(await db.from('recordings').update({ status: 'ready' }).eq('owner_id', user.id).eq('status', 'recording'));
      const maxParts = Math.min(LONGEST, Math.max(1, Math.floor(room / PART_BYTES)));
      const deck = UUID.test(body.deckId || '') ? need(await db.from('demo_decks').select('id').eq('id', body.deckId).maybeSingle()) : null;
      const title = (typeof body.title === 'string' ? body.title.replace(/\s+/g, ' ').trim() : '').slice(0, 120) || 'Bell Live call';
      const row = need(await db.from('recordings').insert({ owner_id: user.id, deck_id: deck?.id || null, title, mime: body.mime, max_parts: maxParts }).select('id').single());
      return [200, { id: row.id, path: `${user.id}/${row.id}`, maxParts, maxBytes: room }];
    }

    if (action === 'list') {
      const rows = need(await db.from('recordings').select('id, title, seconds, status, mime, created_at').eq('owner_id', user.id).order('created_at', { ascending: false }).limit(200));
      const { why } = await accessFor(cfg, user, headers);
      return [200, {
        recordings: rows.filter((r) => sizes.has(r.id)).map((r) => ({ id: r.id, title: r.title, at: r.created_at, seconds: r.seconds || sizes.get(r.id).parts * 30, bytes: Number(sizes.get(r.id).bytes), mime: r.mime.split(';')[0] })),
        used, limit: (RECORDING_GB[why] ?? RECORDING_GB.trial) * GB,
      }];
    }

    // everything below is about one of the member's own recordings
    const row = UUID.test(body?.id || '') ? need(await db.from('recordings').select('id, mime, title').eq('id', body.id).eq('owner_id', user.id).maybeSingle()) : null;
    if (!row) return [404, { error: 'That recording was not found' }];
    const files = async () => need(await db.storage.from(BUCKET).list(`${user.id}/${row.id}`, { limit: 1000, sortBy: { column: 'name', order: 'asc' } })).map((f) => `${user.id}/${row.id}/${f.name}`);

    if (action === 'finish') {
      if (!sizes.has(row.id)) { need(await db.from('recordings').delete().eq('id', row.id)); return [200, { ok: true, empty: true }]; }
      need(await db.from('recordings').update({ status: 'ready', seconds: Math.max(0, Math.min(8 * 3600, Math.round(Number(body.seconds)) || 0)) }).eq('id', row.id));
      return [200, { ok: true }];
    }
    if (action === 'open') {
      const links = need(await db.storage.from(BUCKET).createSignedUrls(await files(), 2 * 3600));
      return [200, { title: row.title, mime: row.mime.split(';')[0], bytes: Number(sizes.get(row.id)?.bytes || 0), parts: links.map((l) => l.signedUrl) }];
    }
    if (action === 'remove') {
      const names = await files();
      if (names.length) need(await db.storage.from(BUCKET).remove(names));
      need(await db.from('recordings').delete().eq('id', row.id));
      return [200, { ok: true }];
    }
    return [400, { error: 'Something went wrong. Try again.' }];
  } catch (error) {
    console.error('Recordings error', error.code || error.statusCode || '', String(error.message).slice(0, 200));
    return [502, { error: 'Recordings could not be reached. Try again in a minute.' }];
  }
}
