// Prospect research: given a website, company, or a CRM record, the AI looks
// the company up on the web and proposes the prospect fields. The studio only
// fills fields the closer left empty.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { meteredFetch } from './ai-limit.mjs';
import { bearer, memberFromJwt } from './bell-token-core.mjs';
import { brandKit } from './brand.mjs';

const MODEL = 'claude-opus-5-5';
const MAX_CONTINUATIONS = 4;
let client;
const anthropic = () => (client ??= new Anthropic({ fetch: meteredFetch }));

const ResearchOut = z.object({
  found: z.boolean(),
  company: z.string(),
  industry: z.string(),
  website: z.string(),
  pains: z.string(),
  goals: z.string(),
  notes: z.string(),
  value: z.enum(['sales', 'analytics', 'creativity', 'data', 'innovation']),
  value_why: z.string(),
  sources: z.array(z.string()),
});

const SYSTEM = `You research a sales prospect so a closer can prepare a personalized demo. Use web search and web fetch to look at the company's own site first, then reputable sources.

Return:
- found: false if you cannot identify the company with confidence; then leave the other text fields empty.
- company: the brand name only, like "Plaith".
- industry: 2 to 6 words.
- website: one URL only, the company's main site.
- pains: 1 to 3 short sentences on problems a company like this likely has that the closer's offer could address. These are informed guesses, so start with "Likely:".
- goals: 1 to 2 short sentences on what they are probably trying to achieve right now, based on what they publish. Start with "Likely:".
- notes: 2 to 4 short facts worth knowing before the call (what they sell, who they sell to, size or location, recent news). Only facts you saw in a source.
- value: what this buyer most likely values in a pitch, judged from how they present themselves: sales (a plain business case: problem, proof, payoff; the default for owner-run local businesses), analytics (numbers, ROI, reports), creativity (brand, story, craft), data (visual thinkers who like charts and diagrams) or innovation (new ideas, speed, product).
- value_why: one short sentence with the evidence for that choice.
- sources: the URLs you relied on.

Never invent numbers, names, or news. Plain sentences, no em dashes, no emojis.`;

const clip = (v, n) => String(v ?? '').replace(/—/g, ', ').slice(0, n);

export async function handleResearch(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  const p = body?.prospect || {};
  if (!p.website?.trim() && !p.company?.trim()) return [400, { error: 'Add a company name or website first' }];
  return research(p, body?.offer);
}

export async function research(p, offer) {
  const known = [
    p.company && `Company: ${clip(p.company, 120)}`,
    p.website && `Website: ${clip(p.website, 200)}`,
    p.industry && `Industry: ${clip(p.industry, 120)}`,
    p.contact && `Contact: ${clip(p.contact, 120)}${p.role ? `, ${clip(p.role, 120)}` : ''}`,
    p.notes && `Existing notes: ${clip(p.notes, 2000)}`,
  ].filter(Boolean).join('\n');
  const messages = [{
    role: 'user',
    content: `<prospect>\n${known}\n</prospect>\n${offer ? `<closer_offer>\n${clip(offer, 2000)}\n</closer_offer>\n` : ''}Research this prospect.`,
  }];

  try {
    let response;
    for (let i = 0; i <= MAX_CONTINUATIONS; i++) {
      response = await anthropic().beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        output_config: { effort: 'medium', format: betaZodOutputFormat(ResearchOut) },
        tools: [
          { type: 'web_search_20260209', name: 'web_search', max_uses: 3 },
          { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 3, max_content_tokens: 6000 },
        ],
        system: SYSTEM,
        messages,
      });
      if (response.stop_reason !== 'pause_turn') break;
      // server-side tool loop paused: send the turn back and let it resume
      messages.push({ role: 'assistant', content: response.content });
    }
    if (response.stop_reason === 'refusal') return [422, { error: 'Research was declined for this prospect' }];
    const out = response.parsed_output;
    if (!out) return [502, { error: 'Research came back incomplete. Try again.' }];
    if (!out.found) return [404, { error: 'Could not find this company online. Check the website or name.' }];
    let kit = { colors: [], logo: null };
    try { kit = await brandKit(out.website || p.website); } catch { /* brand kit is optional */ }
    return [200, {
      brandColors: kit.colors,
      brandLogo: kit.logo,
      value: out.value,
      valueWhy: clip(out.value_why, 200),
      prospect: {
        company: clip(out.company, 120), industry: clip(out.industry, 120), website: clip(out.website, 200),
        pains: clip(out.pains, 600), goals: clip(out.goals, 400), notes: clip(out.notes, 1200),
      },
      sources: (out.sources || []).slice(0, 6).map((u) => clip(u, 300)).filter((u) => /^https?:\/\//.test(u)),
    }];
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return [429, { error: 'Research is busy. Try again in a moment.' }];
    if (error instanceof Anthropic.APIError) {
      console.error(`Research error ${error.status}:`, error.message);
      return [502, { error: 'Research is unavailable right now' }];
    }
    console.error(error);
    return [500, { error: 'Research failed' }];
  }
}
