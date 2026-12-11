import { supabase } from '../supabase';

const authHeader = async () => {
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
};

// Plain-language message for when Bell itself can't be reached (offline, or the
// browser's own "Failed to fetch" / "Load failed" wording).
const OFFLINE_MESSAGE = "Can't reach Bell right now. Check your connection and try again.";

export async function postJson(path, body, { auth = true } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(auth ? await authHeader() : {}) },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (e instanceof TypeError) throw new Error(OFFLINE_MESSAGE);
    throw e;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // live calls need a plan: the studio opens the Plan tab (DemoStudio)
    if (data.code === 'plan_required') window.dispatchEvent(new Event('bell:plan'));
    throw Object.assign(new Error(data.error || (res.status >= 500 ? OFFLINE_MESSAGE : 'Something went wrong. Try again.')), { code: data.code });
  }
  return data;
}

export const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
  reader.onerror = () => reject(new Error('Could not read that file'));
  reader.readAsDataURL(file);
});

// ----- saved decks (Supabase, owner-only via RLS) -----

export async function listDecks() {
  const ask = (columns) => supabase.from('demo_decks').select(columns).order('updated_at', { ascending: false });
  const columns = 'id, title, template, prospect, updated_at, deck, owner_id, locked';
  let { data, error } = await ask(`${columns}, team_id`);
  // 42703: the database has no teams or locks yet, so there is nothing to mark
  if (error?.code === '42703') ({ data, error } = await ask(columns.replace(', locked', '')));
  if (error) throw error;
  return data;
}

export async function getDeck(id) {
  const { data, error } = await supabase.from('demo_decks').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveDeck(row) {
  const fields = {
    title: row.title || 'Untitled demo',
    template: row.template,
    prospect: row.prospect || {},
    deck: row.deck || { cues: [] },
    brief: row.brief || '',
  };
  const query = row.id
    ? supabase.from('demo_decks').update(fields).eq('id', row.id).select().single()
    : supabase.from('demo_decks').insert(fields).select().single();
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

// Share a presentation with your team, or (null) take it back.
export async function shareDeck(id, teamId) {
  const { error } = await supabase.from('demo_decks').update({ team_id: teamId }).eq('id', id);
  if (error) throw error;
}

// Your own private copy of a presentation (a teammate's, or yours).
export async function copyDeck(id) {
  const from = await getDeck(id);
  if (!from || from.locked) throw new Error('That presentation is no longer shared');
  return saveDeck({ title: `${from.title} (copy)`.slice(0, 120), template: from.template, prospect: { ...from.prospect, materialIds: [] }, deck: from.deck, brief: from.brief });
}

export async function deleteDeck(id) {
  const { error } = await supabase.from('demo_decks').delete().eq('id', id);
  if (error) throw error;
}

// A new call's room: the server names it and ties it to the signed-in member,
// so only they can host it and share its guest link.
export const createRoom = async (title = 'demo') => (await postJson('/api/room', { title })).roomName;

// ----- saved material (private Supabase bucket + table, owner-only) -----

const BUCKET = 'demo-materials';

export async function listMaterials() {
  const { data, error } = await supabase.from('demo_materials').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function uploadMaterialFile(file) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in required');
  const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-80);
  const path = `${user.id}/${crypto.randomUUID()}-${safe}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw error;
  return path;
}

export async function createMaterial(row) {
  const { data, error } = await supabase.from('demo_materials').insert(row).select().single();
  if (error) throw error;
  return data;
}

export async function deleteMaterial(material) {
  const { error: fileError } = await supabase.storage.from(BUCKET).remove([material.storage_path]);
  if (fileError) throw fileError;
  const { error } = await supabase.from('demo_materials').delete().eq('id', material.id);
  if (error) throw error;
}

export async function materialBase64(material) {
  const { data, error } = await supabase.storage.from(BUCKET).download(material.storage_path);
  if (error) throw error;
  return fileToBase64(data);
}

// ---------- slide photos ----------
// Photos the presenter puts on a slide. Guests load them too, so they go to the
// public profile-photos bucket under the presenter's own folder, downscaled to
// a sharp but light JPEG first (the bucket takes images up to 5 MB).
const SLIDE_PHOTO_BUCKET = 'profile-photos';

async function downscale(file, max = 1920) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('That image could not be opened'));
      el.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadSlidePhoto(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Pick an image file');
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to add photos');
  const blob = await downscale(file);
  if (!blob) throw new Error('That image could not be read');
  const path = `${user.id}/slides/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(SLIDE_PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return supabase.storage.from(SLIDE_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

// The member's own photo: cropped square from the centre, 512 px, to their folder
// in the same public bucket (guests see it on the call's badge).
export async function uploadAvatar(file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Pick an image file');
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Sign in to change your photo');
  const url = URL.createObjectURL(file);
  let blob = null;
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('That image could not be opened'));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 512, 512);
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  } finally {
    URL.revokeObjectURL(url);
  }
  if (!blob) throw new Error('That image could not be read');
  const path = `${user.id}/avatar-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(SLIDE_PHOTO_BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
  return supabase.storage.from(SLIDE_PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

// ----- live results (votes on plans, booked slots), owner-only via RLS -----
// Recorded by the presenter's browser from what guests send over the call;
// one row per guest per cue, so changing a vote updates it.
export async function recordResult({ deckId, room, cueIndex, cueTitle, kind, choice, label, voterId, voterName }) {
  if (!deckId) return;
  const { error } = await supabase.from('demo_results').upsert({
    deck_id: deckId, room, cue_index: cueIndex, cue_title: (cueTitle || '').slice(0, 200), kind, choice,
    label: (label || '').slice(0, 120), voter_id: voterId, voter_name: (voterName || '').slice(0, 80), updated_at: new Date().toISOString(),
  }, { onConflict: 'deck_id,room,cue_index,kind,voter_id' });
  if (error) throw error;
}

export async function listResults(deckId) {
  const { data, error } = await supabase.from('demo_results').select('*').eq('deck_id', deckId).order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  return data || [];
}
