// Presentation modes: what the prospect values decides how the deck looks and
// what it leads with. Plain data so the server (prompting) and the browser
// (rendering) share one definition. Each mode is one Figma template.
export const MODES = [
  {
    id: 'sales', label: 'Results', blurb: 'Problem, proof and payoff', style: 'Decode',
    guidance: 'This buyer wants the business case. Tell it as problem, cost of the problem, what changes, how it works, proof, then the next step. Prefer flow cues for how it works, stat and bars cues for proof with real figures, and short, confident titles whose last clause lands the point.',
  },
  {
    id: 'creativity', label: 'Creativity', blurb: 'Brand, story and craft', style: 'Editorial',
    guidance: 'This buyer values creativity. Tell it as a story with a clear before and after, in vivid plain language. Use fewer numbers and more title cues that land one idea each, show the work and the craft, and keep it personal to their brand.',
  },
  {
    id: 'analytics', label: 'Analytics', blurb: 'Numbers, insight and ROI', style: 'Voice of Customer',
    guidance: 'This buyer values analytics. Lead with measurable outcomes. Prefer stat and bars cues wherever the material has real figures, make flow steps concrete and checkable, and close on a clear, low-risk next step. Every claim should point at a number or a result.',
  },
  {
    id: 'data', label: 'Visual', blurb: 'Charts, shapes and timelines', style: 'Infographic',
    guidance: 'This buyer takes things in visually. Turn every idea into a picture: steps as a process, comparisons as bars, single results as a big number and tools as a connected hub. Keep every title short and plain, and keep each supporting line to one sentence.',
  },
  {
    id: 'innovation', label: 'Innovation', blurb: 'Product, vision and speed', style: 'Product review',
    guidance: 'This buyer values innovation. Frame what becomes possible, how fast it moves and how it fits the tools they already use. Prefer flow and orbit cues, keep titles short and confident, and back bold lines with real proof from the material.',
  },
  {
    // Bell Live's own presentation. Offered only on a deck built for it (see pickable).
    id: 'bell', own: true, label: 'Bell Live', blurb: 'The 3D bell everyone can ring', style: 'Bell Live',
    guidance: 'This is Bell Live presenting itself to someone who will use it. Explain plainly what it is, why it exists and how it works, with flow cues for steps. Never promise dates or prices.',
  },
];
// The styles to choose from for a deck. Bell Live's own style stays on offer while
// any cue carries a Bell scene, so trying another style never loses the way back.
export const pickable = (current, cues = []) => (current === 'bell' || cues.some((c) => c?.extra?.scene) ? MODES : MODES.filter((m) => !m.own));

export const MODE_IDS = MODES.map((m) => m.id);
export const cleanMode = (v) => (MODE_IDS.includes(v) ? v : '');
export const modeById = (id) => MODES.find((m) => m.id === id) || MODES.find((m) => m.id === 'analytics');

const has = (s, re) => re.test(String(s || '').toLowerCase());

// A sensible default from role first, then industry. Returns { id, reason }.
// Whole words only, and creative industries are checked before the generic
// tech terms, so "Fashion and apparel" is not read as an app business.
const CREATIVE = /\b(agency|agencies|marketing|advertising|design|fashion|apparel|beauty|salon|media|creative|wedding|weddings|events?|hospitality|restaurants?|food|retail|arts?|music|film|photo|photography|interior|florist|jewelry)\b/;
const TECH = /\b(software|saas|tech|technology|ai|apps?|startups?|fintech|crypto|robotics?|automation|platform|cloud|developer|it services|it consulting|it support)\b/;
export function suggestMode({ role, industry } = {}) {
  if (has(role, /\b(cfo|finance|financial|analyst|controller|procurement|accounting|data)\b/)) return { id: 'analytics', reason: 'their role' };
  if (has(role, /\b(cmo|marketing|brand|creative|design|content|social|community)\b/)) return { id: 'creativity', reason: 'their role' };
  if (has(role, /\b(cto|cio|technology|engineering|product|innovation|digital|growth)\b/)) return { id: 'innovation', reason: 'their role' };
  if (has(role, /\b(ceo|owner|founder|president|sales|revenue|operations|ops|gm|general manager|director)\b/)) return { id: 'sales', reason: 'their role' };
  if (has(industry, CREATIVE)) return { id: 'creativity', reason: 'their industry' };
  if (has(industry, TECH)) return { id: 'innovation', reason: 'their industry' };
  if (industry || role) return { id: 'sales', reason: industry ? 'their industry' : 'their role' };
  return { id: 'sales', reason: '' };
}
