// The Plaith x Molsbee Roofing deck exactly as it appears in the Figma file,
// used to render stills and compare them against the design.
export const SAMPLE_THEME = { primary: '#c75d28', accent: '#1d4ed8', secondary: '#d77c32' };
export const SAMPLE_COLLAB = { presenterName: 'Elijah Rose', prospectName: 'Molsbee Roofing', sellerName: 'Plaith' };
export const SAMPLE_CHROME = { roomTitle: 'Plaith for Molsbee Roofing', count: 2, presenterName: 'Elijah', guestName: 'Shane', guestInitials: 'SS' };
export const SAMPLE_CUES = [
  { id: 'c1', kind: 'title', eyebrow: 'Molsbee Roofing', title: 'More inspection requests across Palm Beach County', body: 'A done-for-you ad team for Facebook and Instagram, so your crew stays on roofs, not in Ads Manager.', icon: 'CalendarCheck' },
  { id: 'c2', kind: 'title', eyebrow: 'Sound familiar', title: 'Storm season spikes, an already busy office', body: 'Leads swing with the weather and dozens of local roofers chase the same homeowners.', icon: 'CloudLightning' },
  { id: 'c3', kind: 'flow', eyebrow: 'How it works', title: 'Your ad team runs every week', body: '', steps: ['Connect your ad account', 'Team builds your ads', 'Test what works', 'Keep winners, replace the rest'], stepIcons: ['Link', 'PenTool', 'Gauge', 'Trophy'], icon: 'Workflow' },
  { id: 'c4', kind: 'stat', eyebrow: 'Real example', title: '€200 in ads, one €12,400 customer', body: '', stat: { value: 12400, prefix: '€', suffix: '', label: 'Revenue from one customer, single case from a group project' }, icon: 'DollarSign' },
  { id: 'c5', kind: 'orbit', eyebrow: 'Fits your setup', title: 'Built around your own Meta account', body: '', chips: ['Plaithy assistant', 'Your ad account', 'Dashboard', 'Instagram', 'Facebook', 'Weekly PDF report'], chipIcons: ['Bot', 'brand:meta', 'LayoutDashboard', 'brand:instagram', 'brand:facebook', 'FileText'], icon: 'Link' },
  { id: 'c6', kind: 'bars', eyebrow: 'Plans', title: 'Pick the pace that fits Molsbee', body: 'Ad spend goes straight to Meta. Cancel monthly with 7 days notice.', items: [{ label: 'Start', value: 899, display: '$899' }, { label: 'Growth', value: 1699, display: '$1,699', accent: true, badge: 'Most picked' }, { label: 'Scale', value: 5599, display: '$5,599' }], icon: 'BarChart3' },
  { id: 'c7', kind: 'cta', eyebrow: 'Next step', title: 'Choose your plan, ads start after onboarding', body: 'A 30 to 60 minute kickoff, then your first ads go live.', icon: 'Handshake' },
];
