// Presentation templates. `structure` is what the AI follows; `asks` tells the
// closer which details matter most for this kind of call.
export const TEMPLATES = [
  {
    id: 'product-demo',
    outline: [['Target', 'Their goal'], ['CircleAlert', 'The problem'], ['Workflow', 'How it works'], ['TrendingUp', 'Proof'], ['Plug', 'Fits their stack'], ['Flag', 'Next step']],
    name: 'Product demo',
    icon: 'Presentation',
    blurb: 'Walk a qualified prospect through the product and close on a next step.',
    structure: 'Open on their goal, the problem in their words, how the product works as a short flow, proof or results, how it fits their stack, the next step.',
    asks: ['What the product does', 'Their biggest problem', 'Tools they use today'],
  },
  {
    id: 'discovery',
    outline: [['ListOrdered', 'Agenda'], ['NotebookPen', 'What we know'], ['CircleHelp', 'Key questions'], ['Handshake', 'Where we help'], ['Flag', 'Next step']],
    name: 'Discovery call',
    icon: 'Search',
    blurb: 'Light visuals that frame the conversation and keep it on what they need.',
    structure: 'Agenda as a short flow, what we already know about them, the 3 questions that decide fit, where we usually help, the agreed next step. Keep cues few and conversational.',
    asks: ['What you already know about them', 'What would make them a fit'],
  },
  {
    id: 'pilot',
    outline: [['Target', 'Pilot goal'], ['Workflow', 'Scope'], ['Gauge', 'Success measures'], ['CalendarRange', 'Timeline'], ['ClipboardList', 'What we need'], ['Rocket', 'Start']],
    name: 'Pilot proposal',
    icon: 'Rocket',
    blurb: 'Pitch a scoped trial with clear success measures and a start date.',
    structure: 'The goal of the pilot, scope as a flow, how success is measured, timeline, what they need to provide, the ask to start.',
    asks: ['Pilot length and scope', 'How success will be measured', 'Price or terms if any'],
  },
  {
    id: 'agency-pitch',
    outline: [['Building2', 'Who we are'], ['TrendingUp', 'Results'], ['Workflow', 'Our process'], ['Layers', 'What we cover'], ['Gift', 'The offer']],
    name: 'Agency pitch',
    icon: 'Sparkles',
    blurb: 'Show who you are, how you work, and results for clients like them.',
    structure: 'Who we are, results for similar clients if provided, our process as a flow, the channels or tools we cover, the offer and next step.',
    asks: ['Your services', 'Client results you can share', 'The offer'],
  },
];

export const templateById = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
