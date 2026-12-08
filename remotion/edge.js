// Hard cases for the slide layouts: long text, many or few items, odd numbers,
// missing fields, and brand colors that are very dark or very light.
export const EDGE_THEMES = [
  { primary: '#0f766e', accent: '#d97706', secondary: '#14b8a6' },
  { primary: '#1f2937', accent: '#db2777', secondary: '#4b5563' },
  { primary: '#eab308', accent: '#2563eb', secondary: '#facc15' },
];
export const EDGE_COLLAB = { presenterName: 'Alexandria Montgomery', prospectName: 'Northwind Roofing and Restoration', sellerName: 'Brightline' };
export const EDGE_CUES = [
  { id: 'e1', kind: 'title', eyebrow: 'Northwind Roofing Group', title: 'More booked roof inspections every single week without hiring another sales rep', body: 'A done for you outreach team that researches every homeowner lead, writes a personal message, checks quality and books the inspection on your calendar.', icon: 'CalendarCheck' },
  { id: 'e2', kind: 'title', eyebrow: '', title: 'Why now', body: '', icon: '' },
  { id: 'e3', kind: 'flow', eyebrow: 'How it works', title: 'Six steps from first signal to a signed contract', body: '', steps: ['Find the buying signal', 'Research every homeowner', 'Write a personal message', 'Run the quality checks', 'Book the roof inspection', 'Hand over to your closer'], stepIcons: ['Search', 'Users', 'PenTool', 'ShieldCheck', 'CalendarCheck', 'Handshake'], icon: 'Workflow' },
  { id: 'e4', kind: 'flow', eyebrow: 'Process', title: 'Two steps', body: '', steps: ['Connect', 'Launch'], stepIcons: ['Link', 'Rocket'], icon: 'Workflow' },
  { id: 'e5', kind: 'stat', eyebrow: 'Return on ad spend', title: 'Every dollar in ads came back almost five times over', body: '', stat: { value: 4.75, prefix: '', suffix: 'x', label: 'Average return across the last twelve client accounts, measured over ninety days' }, icon: 'TrendingUp' },
  { id: 'e6', kind: 'stat', eyebrow: 'Retention', title: 'Clients stay', body: '', stat: { value: 87, prefix: '', suffix: '%', label: 'Renew after the first quarter' }, icon: 'Heart' },
  { id: 'e7', kind: 'bars', eyebrow: 'Plans and pricing', title: 'Pick the plan that matches how fast you want to grow', body: 'Ad spend goes straight to the platform. Cancel monthly with seven days notice.', items: [{ label: 'Starter', value: 899, display: '$899' }, { label: 'Professional', value: 1699, display: '$1,699' }, { label: 'Regional growth plan', value: 3200, display: '$3,200', accent: true, badge: 'Most picked' }, { label: 'Enterprise', value: 5599, display: '$5,599' }, { label: 'Statewide scale', value: 8400, display: '$8,400' }, { label: 'Custom', value: 12400, display: '$12,400' }], icon: 'BarChart3' },
  { id: 'e8', kind: 'bars', eyebrow: 'Result', title: 'One number', body: '', items: [{ label: 'Reply rate', value: 6.8, display: '6.8%', accent: true }], icon: 'BarChart3' },
  { id: 'e9', kind: 'orbit', eyebrow: 'Fits your stack', title: 'Plugs into the eight tools your team already uses', body: '', chips: ['Google Business', 'HubSpot CRM pipeline', 'Instagram', 'Facebook', 'Weekly PDF report', 'Calendar booking', 'QuickBooks invoices', 'Slack alerts'], chipIcons: ['brand:google', 'brand:hubspot', 'brand:instagram', 'brand:facebook', 'FileText', 'CalendarCheck', 'brand:quickbooks', 'MessageCircle'], icon: 'Link' },
  { id: 'e10', kind: 'orbit', eyebrow: 'Channels', title: 'Two channels', body: '', chips: ['Email', 'Phone'], chipIcons: ['Mail', 'Phone'], icon: 'Share2' },
  { id: 'e11', kind: 'cta', eyebrow: 'Next step', title: 'Start with a two week pilot on your own domain and keep everything we build', body: '', icon: 'Rocket' },
  { id: 'e12', kind: 'cta', eyebrow: 'Book the kickoff', title: 'Ready when you are', body: 'A thirty to sixty minute kickoff call. We set up tracking and connect your ad account. Your first ads go live within a week.', icon: 'Handshake' },
];
