// Bell Live AI: builds personalized presentation decks and runs the in-room
// assistant. Both routes require a signed-in Bell member.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import JSZip from 'jszip';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { meteredFetch } from './ai-limit.mjs';
import { bearer, memberFromJwt } from './bell-token-core.mjs';
import { BRANDS, ICONS, KIND_DEFAULT_ICON, cleanIcon } from '../src/presentation/iconSet.js';
import { cleanMode, modeById } from '../src/presentation/modes.js';

const MODEL = 'claude-opus-5-5';
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const KINDS = ['title', 'stat', 'flow', 'bars', 'orbit', 'cta'];
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

// Zero-arg client: ANTHROPIC_API_KEY, or the local `ant auth login` profile.
let client;
const anthropic = () => (client ??= new Anthropic({ fetch: meteredFetch }));

// ---------- schema the model fills ----------

const CueOut = z.object({
  kind: z.enum(KINDS),
  eyebrow: z.string(),
  title: z.string(),
  body: z.string(),
  stat_value: z.number().nullable(),
  stat_prefix: z.string(),
  stat_suffix: z.string(),
  stat_label: z.string(),
  steps: z.array(z.string()),
  bars: z.array(z.object({ label: z.string(), value: z.number(), display: z.string(), accent: z.boolean(), badge: z.string() })),
  chips: z.array(z.string()),
  notes: z.string(),
  keywords: z.array(z.string()),
  icon: z.string(),
  step_icons: z.array(z.string()),
  chip_icons: z.array(z.string()),
  button: z.string(),
});
const DeckOut = z.object({
  title: z.string(),
  brief: z.string(),
  cues: z.array(CueOut),
});

const clip = (s, n) => String(s ?? '').replace(/—/g, ', ').slice(0, n);

// Map the flat model output to the cue shape the stage renders.
export function normalizeDeck(out) {
  const cues = (out.cues || []).slice(0, 12).map((c, i) => {
    const cue = {
      id: `c${i + 1}`,
      kind: KINDS.includes(c.kind) ? c.kind : 'title',
      eyebrow: clip(c.eyebrow, 40),
      title: clip(c.title, 90),
      body: clip(c.body, 240),
      notes: clip(c.notes, 600),
      keywords: (c.keywords || []).slice(0, 5).map((k) => clip(k, 40).toLowerCase()).filter(Boolean),
      icon: cleanIcon(c.icon),
    };
    if (cue.kind === 'cta' && clip(c.button, 40).trim()) cue.button = clip(c.button, 40).trim();
    if (cue.kind === 'stat' && Number.isFinite(c.stat_value)) {
      cue.stat = { value: c.stat_value, prefix: clip(c.stat_prefix, 4), suffix: clip(c.stat_suffix, 6), label: clip(c.stat_label, 80) };
    }
    if (cue.kind === 'flow') {
      cue.steps = (c.steps || []).slice(0, 6).map((s) => clip(s, 28));
      cue.stepIcons = cue.steps.map((_, i) => cleanIcon(c.step_icons?.[i]) || 'CircleCheck');
    }
    if (cue.kind === 'bars') {
      cue.items = (c.bars || []).slice(0, 6).map((b) => ({
        label: clip(b.label, 20), value: Number(b.value) || 0, display: clip(b.display, 12), accent: Boolean(b.accent), badge: clip(b.badge, 24),
      }));
    }
    if (cue.kind === 'orbit') {
      cue.chips = (c.chips || []).slice(0, 8).map((s) => clip(s, 20));
      cue.chipIcons = cue.chips.map((_, i) => cleanIcon(c.chip_icons?.[i]) || 'Sparkles');
    }
    // a visual with no data falls back to a title card rather than rendering empty
    if ((cue.kind === 'stat' && !cue.stat) || (cue.kind === 'flow' && !cue.steps?.length)
      || (cue.kind === 'bars' && !cue.items?.length) || (cue.kind === 'orbit' && !cue.chips?.length)) cue.kind = 'title';
    if (!cue.icon) cue.icon = KIND_DEFAULT_ICON[cue.kind];
    return cue;
  });
  return { title: clip(out.title, 120), brief: clip(out.brief, 20000), deck: { cues } };
}

// ---------- uploaded material ----------

// Vercel caps a request body at 4.5 MB, so the browser uploads material to
// Supabase Storage first and sends only its path. The file is read back here
// as the signed-in member (storage RLS keeps each owner to their own folder).
const MATERIAL_BUCKET = 'demo-materials';
async function fromStorage(cfg, jwt, userId, list) {
  const out = [];
  for (const m of list) {
    if (!m?.path) { out.push(m); continue; }
    const path = String(m.path);
    if (!path.startsWith(`${userId}/`) || path.includes('..')) throw Object.assign(new Error('That file could not be opened. Upload it again.'), { status: 403 });
    const supabase = createClient(cfg.supabaseUrl, cfg.supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data, error } = await supabase.storage.from(MATERIAL_BUCKET).download(path);
    if (error || !data) throw Object.assign(new Error('That file could not be opened. Upload it again.'), { status: 404 });
    const buf = Buffer.from(await data.arrayBuffer());
    if (buf.length > MAX_UPLOAD_BYTES) throw Object.assign(new Error('File is larger than 20 MB'), { status: 413 });
    out.push({ name: m.name, base64: buf.toString('base64') });
  }
  return out;
}

async function pptxText(buf) {
  const zip = await JSZip.loadAsync(buf);
  const slides = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const out = [];
  for (const [i, name] of slides.entries()) {
    const xml = await zip.file(name).async('string');
    const text = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join(' ')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    if (text.trim()) out.push(`Slide ${i + 1}: ${text.trim()}`);
  }
  return out.join('\n');
}

const xmlText = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`, 'g'))].map((m) => m[1]);
const unescape = (t) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

// Word: one line per paragraph.
async function docxText(buf) {
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml) return '';
  return xml.split(/<\/w:p>/).map((p) => unescape(xmlText(p, 'w:t').join(''))).filter((l) => l.trim()).join('\n');
}

// Excel: each sheet as rows of tab-separated cells (shared strings resolved).
async function xlsxText(buf) {
  const zip = await JSZip.loadAsync(buf);
  const sharedXml = await zip.file('xl/sharedStrings.xml')?.async('string');
  const shared = sharedXml ? sharedXml.split(/<\/si>/).map((si) => unescape(xmlText(si, 't').join(''))) : [];
  const sheets = Object.keys(zip.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((x, y) => Number(x.match(/\d+/)[0]) - Number(y.match(/\d+/)[0]));
  const out = [];
  for (const [i, name] of sheets.entries()) {
    const xml = await zip.file(name).async('string');
    const rows = [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].slice(0, 400).map((r) => [...r[1].matchAll(/<c([^>]*)>([\s\S]*?)<\/c>/g)].map((c) => {
      const v = (c[2].match(/<v>([^<]*)<\/v>/) || [])[1] ?? unescape(xmlText(c[2], 't').join(''));
      return / t="s"/.test(c[1]) ? shared[Number(v)] ?? '' : unescape(String(v ?? ''));
    }).join('\t')).filter((r) => r.trim());
    if (rows.length) out.push(`Sheet ${i + 1}:\n${rows.join('\n')}`);
  }
  return out.join('\n\n');
}

// OpenDocument text, slides or sheets: paragraphs and cells in order.
async function odfText(buf) {
  const zip = await JSZip.loadAsync(buf);
  const xml = await zip.file('content.xml')?.async('string');
  if (!xml) return '';
  return unescape(xml.replace(/<\/text:p>|<\/text:h>|<\/table:table-row>/g, '\n').replace(/<table:table-cell[^>]*>/g, '\t').replace(/<[^>]+>/g, ''))
    .split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
}

// Web pages and rich text: the readable words.
const htmlText = (t) => unescape(t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s+/g, '\n').trim();
const rtfText = (t) => t.replace(/\\par[d]?/g, '\n').replace(/\{\\\*[^{}]*\}/g, '').replace(/\\'[0-9a-f]{2}/gi, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '').replace(/\n\s+/g, '\n').trim();

const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// Formats that need an export first, with how to do it.
const EXPORT_FIRST = {
  key: 'Keynote files cannot be read directly. In Keynote, choose File, Export To, PowerPoint or PDF, then upload that.',
  pages: 'Pages files cannot be read directly. In Pages, choose File, Export To, Word or PDF, then upload that.',
  numbers: 'Numbers files cannot be read directly. In Numbers, choose File, Export To, Excel or CSV, then upload that.',
  ppt: 'Old .ppt files cannot be read. Save it as .pptx or PDF in PowerPoint, then upload that.',
  doc: 'Old .doc files cannot be read. Save it as .docx or PDF in Word, then upload that.',
  xls: 'Old .xls files cannot be read. Save it as .xlsx or CSV in Excel, then upload that.',
};

const asText = (name, kind, text) => [{ type: 'text', text: `<uploaded_${kind} name="${name}">\n${text.slice(0, 200000)}\n</uploaded_${kind}>` }];
const needText = (text, what) => {
  if (!text.trim()) throw Object.assign(new Error(`No text found in that ${what}`), { status: 400 });
  return text;
};

// Returns content blocks describing the upload, or throws a user-facing error.
export async function materialBlocks(material) {
  if (material?.base64 === '') throw Object.assign(new Error('That file is empty. Upload it again.'), { status: 400 });
  if (!material?.base64) return [];
  const buf = Buffer.from(material.base64, 'base64');
  if (!buf.length) throw Object.assign(new Error('That file is empty. Upload it again.'), { status: 400 });
  if (buf.length > MAX_UPLOAD_BYTES) throw Object.assign(new Error('File is larger than 20 MB'), { status: 413 });
  const name = String(material.name || 'upload').slice(0, 120).replace(/"/g, '');
  const ext = (name.toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
  if (ext === 'pdf') {
    return [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: buf.toString('base64') }, title: name }];
  }
  if (ext === 'pptx') return asText(name, 'deck', needText(await pptxText(buf), 'PowerPoint file'));
  if (ext === 'docx') return asText(name, 'document', needText(await docxText(buf), 'Word file'));
  if (ext === 'xlsx') return asText(name, 'spreadsheet', needText(await xlsxText(buf), 'Excel file'));
  if (['odt', 'odp', 'ods'].includes(ext)) return asText(name, 'document', needText(await odfText(buf), 'file'));
  if (['html', 'htm'].includes(ext)) return asText(name, 'page', needText(htmlText(buf.toString('utf8')), 'web page'));
  if (ext === 'rtf') return asText(name, 'document', needText(rtfText(buf.toString('utf8')), 'file'));
  if (['txt', 'md', 'markdown', 'csv', 'tsv', 'json'].includes(ext)) return asText(name, 'notes', buf.toString('utf8'));
  if (IMAGE_TYPES[ext]) {
    if (buf.length > MAX_IMAGE_BYTES) throw Object.assign(new Error('Images can be up to 5 MB'), { status: 413 });
    return [{ type: 'image', source: { type: 'base64', media_type: IMAGE_TYPES[ext], data: buf.toString('base64') } }, { type: 'text', text: `The image above is the uploaded file "${name}".` }];
  }
  if (EXPORT_FIRST[ext]) throw Object.assign(new Error(EXPORT_FIRST[ext]), { status: 400 });
  throw Object.assign(new Error('That file type cannot be read. Upload a PDF, PowerPoint, Word, Excel, text or image file.'), { status: 400 });
}

// ---------- generate ----------

const GENERATE_SYSTEM = `You build short live-demo presentations for a salesperson ("the closer") who presents them on a video call. Each presentation is a list of cues. Every cue appears full screen as a designed slide while the closer talks: a short headline on the left and an animated visual on the right. It replaces sharing a slide deck, so it must carry the whole pitch, but on-screen text stays short and the talking lives in the notes.

Cue kinds and when to use them:
- title: an opener or a section statement. Needs eyebrow, title, body.
- stat: one striking number. Needs stat_value, plus stat_prefix or stat_suffix (like "$" or "%") and a stat_label saying what the number measures and where it came from.
- flow: a process of 3 to 5 short steps (2 to 4 words each).
- bars: a comparison of 2 to 5 values such as before and after, or plans and prices. Each bar needs a label, a numeric value, and a display string like "6.8%". Mark the best or recommended bar accent true, and give that one bar a badge of 1 to 3 words when it helps (like "Most picked"); leave badge empty otherwise.
- orbit: 3 to 8 short names that surround the product, like integrations, teams, or channels.
- cta: the closing ask with one clear next step. Needs button: 2 to 4 words on the slide's button that name that step, like "Book the kickoff" or "Start the trial".

Personalize everything to the prospect: name their company, use their words for their problems, and order the story around what they care about most. The closer's material describes the product; the prospect details describe the buyer.

Numbers: only use figures that appear in the closer's material or the prospect details. Never invent statistics, results, or prices. When no real figure supports a stat or bars cue, use a different kind. If a cue relies on a figure the closer should double check, say so in its notes.

Fields: eyebrow is 1 to 3 words. title is at most 8 words. body is at most 25 words, or empty. notes is 1 to 3 sentences of what to say and what to ask, written to the closer. keywords are 2 to 4 short phrases the closer would naturally say when moving to that cue, lowercase, distinct from the other cues' keywords. Fill unused fields with empty strings, empty arrays, or null.

brief: 6 to 12 plain sentences for an assistant who will help the closer live during the call. Cover what is being sold, who the prospect is, their likely priorities and objections, and the facts from the material worth having at hand.

Icons make the visual match the copy, so choose them for meaning and from the prospect's world (a house or hard hat for a roofer, a chart for a finance team):
- icon: one icon that captures this cue's headline (a storm for storm season, a calendar for booked inspections, a handshake for a partnership).
- step_icons: one icon per step, same order as steps.
- chip_icons: one per chip, same order. When a chip names a real product or platform in the brand list, use "brand:<slug>" (for example "brand:instagram"); otherwise pick an icon.
Allowed icons: ${ICONS.join(', ')}.
Allowed brands: ${BRANDS.map((b) => `brand:${b}`).join(', ')}.
Use exactly these names. Use empty arrays when a cue has no steps or chips.

Write plainly. Never use em dashes. No emojis. Produce 5 to 8 cues unless the template asks for a different structure.`;

export async function handleGenerate(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  try {
    const materials = await fromStorage(cfg, bearer(headers), member.user.id, Array.isArray(body?.materials) ? body.materials.slice(0, 3) : []);
    return buildDeck({ ...body, materials }, member.profile.display_name);
  } catch (e) {
    return [e.status || 400, { error: e.message }];
  }
}

export async function buildDeck(body, closerName) {
  const template = body?.template || {};
  const prospect = body?.prospect || {};
  const seller = body?.seller || {};
  const mode = modeById(cleanMode(body?.mode) || 'analytics');
  let blocks = [];
  try {
    const list = [...(Array.isArray(body?.materials) ? body.materials : []), ...(body?.material ? [body.material] : [])].slice(0, 3);
    for (const m of list) blocks.push(...(await materialBlocks(m)));
  } catch (e) {
    return [e.status || 400, { error: e.message }];
  }

  const field = (label, v) => (v ? `${label}: ${clip(v, 2000)}` : null);
  const request = [
    `<template name="${clip(template.name, 60)}">\n${clip(template.structure, 2000)}\n</template>`,
    `<presentation_mode name="${mode.label}">\n${mode.guidance} Use the vocabulary of the prospect's industry throughout.\n</presentation_mode>`,
    `<seller>\n${[field('Product or offer', seller.product), field('Closer name', closerName)].filter(Boolean).join('\n')}\n</seller>`,
    `<prospect>\n${[
      field('Company', prospect.company), field('Contact', prospect.contact), field('Role', prospect.role),
      field('Industry', prospect.industry), field('Website', prospect.website),
      field('Their problems', prospect.pains), field('What they want', prospect.goals),
      field('Other notes', prospect.notes),
    ].filter(Boolean).join('\n')}\n</prospect>`,
    body?.extraText ? `<closer_notes>\n${clip(body.extraText, 20000)}\n</closer_notes>` : null,
    'Build the presentation.',
  ].filter(Boolean).join('\n\n');

  try {
    const response = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'high', format: betaZodOutputFormat(DeckOut) },
      system: GENERATE_SYSTEM,
      messages: [{ role: 'user', content: [...blocks, { type: 'text', text: request }] }],
    });
    if (response.stop_reason === 'refusal') return [422, { error: 'The assistant declined to build this deck. Try rewording the details.' }];
    if (response.stop_reason === 'max_tokens' || !response.parsed_output) return [502, { error: 'The deck came back incomplete. Try again.' }];
    return [200, normalizeDeck(response.parsed_output)];
  } catch (error) {
    return aiError(error);
  }
}

// ---------- an uploaded presentation ----------
// The slides stay exactly as designed. This writes what the presenter needs
// beside each one: a name for it, private notes and the phrases that open it.
export const MAX_PAGES = 40;
const PagesOut = z.object({
  title: z.string(),
  brief: z.string(),
  pages: z.array(z.object({ page: z.number(), title: z.string(), notes: z.string(), keywords: z.array(z.string()) })),
});
const PAGES_SYSTEM = `You prepare a presenter to give a finished slide deck on a video call. The deck is shown exactly as designed; you write what goes beside it.

For every page, in order:
- title: what the page is, at most 8 words. Use the page's own headline when it has one.
- notes: 1 to 3 plain sentences only the presenter sees: what to say, and a question to ask when it fits.
- keywords: 2 to 4 short phrases, lowercase, that the presenter would naturally say when moving on to this page. They must differ from every other page's phrases, and must not be words that appear on, or in the notes for, the page just before it, because saying them turns the page.

title (top level): a short name for the whole presentation.
brief: 6 to 12 plain sentences for an assistant who helps the presenter during the call: what is being presented, to whom if it says, and the facts and figures worth having at hand.

Use only what the pages say. Copy figures exactly and never invent any. If a page has no readable words, describe what it shows. Write plainly, with no em dashes and no emojis.`;

export function normalizePages(out, count) {
  const byPage = new Map((out.pages || []).map((p) => [Number(p.page), p]));
  // Voice cues listen for the next slide's phrases, so a phrase that is also in
  // what the presenter says on the slide before would turn the page early.
  const heard = (t) => ` ${String(t || '').toLowerCase().replace(/[^a-z0-9%\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  return {
    title: clip(out.title, 120), brief: clip(out.brief, 20000),
    pages: Array.from({ length: count }, (_, i) => {
      const p = byPage.get(i + 1) || {};
      const before = byPage.get(i);
      const said = before ? heard(`${before.title} ${before.notes}`) : '';
      return { title: clip(p.title, 90).trim() || `Slide ${i + 1}`, notes: clip(p.notes, 600), keywords: (p.keywords || []).slice(0, 4).map((k) => clip(k, 40).toLowerCase().trim()).filter((k) => k && !said.includes(heard(k).trim())) };
    }),
  };
}

export async function handlePages(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  const count = Math.min(MAX_PAGES, Math.max(1, Math.floor(Number(body?.count) || 0)));
  const path = body?.material?.path;
  if (!path || !/\.pdf$/i.test(path)) return [400, { error: 'Upload the presentation as a PDF' }];
  try {
    const [material] = await fromStorage(cfg, bearer(headers), member.user.id, [{ name: clip(body.material.name, 120) || 'presentation.pdf', path }]);
    const blocks = await materialBlocks({ ...material, name: 'presentation.pdf' });
    const response = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(PagesOut) },
      system: PAGES_SYSTEM,
      messages: [{ role: 'user', content: [...blocks, { type: 'text', text: `Write this for pages 1 to ${count}.` }] }],
    });
    if (response.stop_reason === 'refusal') return [422, { error: 'The assistant could not write notes for this one. Your slides are still ready.' }];
    if (response.stop_reason === 'max_tokens' || !response.parsed_output) return [502, { error: 'The notes came back incomplete. Try again.' }];
    return [200, normalizePages(response.parsed_output, count)];
  } catch (error) {
    if (error.status && !error.type && error.status < 500 && !error.headers) return [error.status, { error: error.message }];
    return aiError(error);
  }
}

// ---------- live assistant ----------

const ASSIST_SYSTEM = `You are the closer's private assistant during a live sales demo on a video call. Only the closer sees your replies, usually while still talking, so they must be fast to read.

Rules: at most 35 words unless asked for more. No preamble and no restating the question: give the one line the closer can say out loud, in quotes, plus at most one short tip. Use the deck, brief, and transcript below; if something is not covered there, say you do not know rather than guessing, and never invent numbers, prices, or customer names. Plain text, no headings, no em dashes, no emojis.

The transcript comes from the closer's microphone only, so the prospect's side is missing unless the closer repeats it.`;

export async function handleAssist(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];

  const deck = body?.deck || {};
  const cues = Array.isArray(deck.cues) ? deck.cues.slice(0, MAX_PAGES) : [];
  const history = (Array.isArray(body?.messages) ? body.messages : [])
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: clip(m.content, 4000) }));
  if (!history.length || history[history.length - 1].role !== 'user') return [400, { error: 'Ask a question' }];

  const context = [
    `<brief>\n${clip(body?.brief, 20000) || 'No brief.'}\n</brief>`,
    `<prospect>\n${clip(JSON.stringify(body?.prospect || {}), 4000)}\n</prospect>`,
    `<deck>\n${cues.map((c, i) => `${i + 1}. [${c.kind}] ${c.title}${c.body ? ` | ${c.body}` : ''}${c.notes ? ` | notes: ${c.notes}` : ''}`).join('\n')}\n</deck>`,
  ].join('\n\n');
  const live = [
    `Current cue: ${Number.isInteger(body?.cueIndex) && cues[body.cueIndex] ? `${body.cueIndex + 1}. ${cues[body.cueIndex].title}` : 'not presenting'}`,
    `<transcript>\n${clip(body?.transcript, 6000) || '(no transcript)'}\n</transcript>`,
  ].join('\n');

  // Stable context is cached; the live state rides on the latest question.
  const messages = history.map((m, i) => (i === history.length - 1
    ? { role: 'user', content: `${live}\n\n${m.content}` }
    : m));

  try {
    const response = await anthropic().beta.messages.create({
      model: MODEL,
      max_tokens: 220,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: [
        { type: 'text', text: ASSIST_SYSTEM },
        { type: 'text', text: context, cache_control: { type: 'ephemeral' } },
      ],
      messages,
    });
    if (response.stop_reason === 'refusal') return [422, { error: 'The assistant declined that one.' }];
    const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    return [200, { text: text || 'No answer came back. Try again.' }];
  } catch (error) {
    return aiError(error);
  }
}

function aiError(error) {
  if (error instanceof Anthropic.AuthenticationError) {
    console.error('Anthropic auth failed. Set ANTHROPIC_API_KEY or run `ant auth login`.');
    return [503, { error: "The AI assistant isn't available right now. Try again later." }];
  }
  if (error instanceof Anthropic.RateLimitError) return [429, { error: 'The assistant is busy. Try again in a moment.' }];
  if (error instanceof Anthropic.BadRequestError) {
    console.error('Anthropic bad request:', error.message);
    return [400, { error: 'The AI could not handle that. Try rewording it.' }];
  }
  if (error instanceof Anthropic.APIError) {
    console.error(`Anthropic error ${error.status}:`, error.message);
    return [502, { error: 'The assistant is unavailable right now' }];
  }
  console.error(error);
  return [500, { error: 'Something went wrong' }];
}

// ---------- read an upload into the offer fields ----------

export const MATERIAL_KINDS = ['Demo deck', 'Offer', 'Pricing', 'Onboarding', 'Case study', 'One-pager', 'Notes', 'Other'];
const ExtractOut = z.object({
  kind: z.enum(MATERIAL_KINDS),
  title: z.string(),
  product: z.string(),
  extra: z.string(),
});

const EXTRACT_SYSTEM = `You read a salesperson's own material (a deck, one-pager, or notes) and pull out what they sell, so it can prefill a demo prep form.

kind: what this document is: Demo deck (a sales or product presentation), Offer (a proposal or offer sheet), Pricing (mainly prices or plans), Onboarding (what happens after signing), Case study (one customer's results), One-pager (a short overview), Notes (talking points), or Other.
title: a short name for the document, at most 6 words, like "Plaith sales deck".
product: 2 to 4 plain sentences: what the product or service is, who it is for, the offer or packages, and any pricing exactly as written. Leave out anything not in the material.
extra: up to 6 short lines of proof points worth using on a call: results, case studies, numbers, guarantees, differentiators. Copy figures exactly as written. Empty if there are none.

Never invent facts or numbers. No em dashes, no emojis.`;

export async function handleExtract(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  try {
    const [material] = await fromStorage(cfg, bearer(headers), member.user.id, [body?.material]);
    return extractOffer(material);
  } catch (e) {
    return [e.status || 400, { error: e.message }];
  }
}

export async function extractOffer(material) {
  let blocks;
  try {
    blocks = await materialBlocks(material);
  } catch (e) {
    return [e.status || 400, { error: e.message }];
  }
  if (!blocks.length) return [400, { error: 'Upload a file first' }];
  try {
    const response = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(ExtractOut) },
      system: EXTRACT_SYSTEM,
      messages: [{ role: 'user', content: [...blocks, { type: 'text', text: 'Fill the form from this material.' }] }],
    });
    if (response.stop_reason === 'refusal') return [422, { error: 'Could not read that file' }];
    const out = response.parsed_output;
    if (!out) return [502, { error: 'Could not read that file. Try again.' }];
    return [200, { kind: out.kind, title: clip(out.title, 80), product: clip(out.product, 2000), extra: clip(out.extra, 2000) }];
  } catch (error) {
    return aiError(error);
  }
}

// ---------- pricing plans: what each tier includes, and its terms ----------

const PlansOut = z.object({
  plans: z.array(z.object({
    plan: z.string(),
    features: z.array(z.string()),
    terms: z.string(),
  })),
});

const PLANS_SYSTEM = `You fill in pricing cards for a sales deck. You get the seller's material (product notes and a brief written from their uploaded files), the presenter's notes for this slide, and the plans on the card (name and price).

For each plan, in the same order and with the same names:
features: up to 5 short lines (max 6 words each) saying what that plan includes, taken from the material. Higher tiers may say "Everything in <lower plan>" as their first line when the material implies it. No prices in features.
terms: one short line (max 9 words) with the plan's terms from the material, like billing, setup fee, minimum term, or cancellation ("Monthly, cancel anytime, $1,699 setup").

Use only what the material says. Copy figures exactly as written. Never invent numbers, guarantees, or inclusions; if the material says nothing about a plan, leave its features empty and its terms empty. Plain text, no em dashes, no emojis.`;

export async function handlePlans(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  const plans = (Array.isArray(body?.plans) ? body.plans : []).slice(0, 3)
    .map((p) => ({ plan: clip(String(p?.plan || ''), 40) || 'Plan', price: Number(p?.price) || 0 }));
  if (!plans.length) return [400, { error: 'Add a plan first' }];
  const material = [body?.product, body?.brief].map((t) => clip(String(t || ''), 20000)).filter(Boolean).join('\n\n');
  if (!material.trim()) return [400, { error: 'Add your material in step 3 first, so there is something to read from' }];
  const prompt = [
    `<material>\n${material}\n</material>`,
    body?.notes ? `<slide_notes>\n${clip(String(body.notes), 2000)}\n</slide_notes>` : null,
    `<plans currency="${clip(String(body?.currency ?? '$'), 3)}" period="${clip(String(body?.period || 'month'), 10)}">\n${plans.map((p, i) => `${i + 1}. ${p.plan}: ${p.price}`).join('\n')}\n</plans>`,
  ].filter(Boolean).join('\n\n');
  try {
    const response = await anthropic().beta.messages.parse({
      model: MODEL,
      max_tokens: 2000,
      betas: [FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'low', format: betaZodOutputFormat(PlansOut) },
      system: PLANS_SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    });
    if (response.stop_reason === 'refusal') return [422, { error: 'Could not fill those plans' }];
    const out = response.parsed_output;
    if (!out?.plans?.length) return [502, { error: 'Nothing came back. Try again.' }];
    return [200, {
      plans: plans.map((p, i) => {
        const o = out.plans[i] || {};
        return {
          features: (Array.isArray(o.features) ? o.features : []).map((f) => clip(String(f), 60)).filter(Boolean).slice(0, 5),
          terms: clip(String(o.terms || ''), 70),
        };
      }),
    }];
  } catch (error) {
    return aiError(error);
  }
}
