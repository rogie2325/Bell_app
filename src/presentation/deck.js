// The demo script. Each cue is one beat of the pitch.
//
// kind      which 3D visual plays: title | stat | flow | bars | orbit | cta
// keywords  phrases that advance to this cue when voice cues are on.
//           Only the NEXT cue listens, so saying a word early never skips ahead.
// notes     shown to the presenter only.
//
// Numbers below are sample placeholders. Replace them with real figures.
export const DECK = {
  id: 'sample-demo',
  name: 'Sample demo',
  cues: [
    {
      id: 'open',
      kind: 'title',
      eyebrow: 'Live demo',
      title: 'Outreach that runs itself',
      body: 'A short look at how the system finds, writes to and books your next customers.',
      keywords: ['let me show you', 'kick things off', 'jump in'],
      notes: 'Quick intro. Ask what they use for outbound today before moving on.',
    },
    {
      id: 'problem',
      kind: 'stat',
      eyebrow: 'The problem',
      title: 'Most cold email never gets read',
      stat: { value: 83, suffix: '%', label: 'of cold emails go unopened (sample figure)' },
      body: 'Generic sequences land in spam or get skipped in the preview pane.',
      keywords: ['the problem', 'never gets read', 'go unopened', 'spam folder'],
      notes: 'Let the number sit. Ask how their current reply rate compares.',
    },
    {
      id: 'how',
      kind: 'flow',
      eyebrow: 'How it works',
      title: 'Four steps, fully automated',
      steps: ['Find a signal', 'Write the message', 'Quality check', 'Book the call'],
      keywords: ['how it works', 'walk you through', 'under the hood', 'four steps'],
      notes: 'One sentence per step. The pulses travel left to right as you talk.',
    },
    {
      id: 'results',
      kind: 'bars',
      eyebrow: 'Results',
      title: 'Reply rate, before and after',
      items: [
        { label: 'Before', value: 1.2, display: '1.2%' },
        { label: 'Month 1', value: 3.4, display: '3.4%' },
        { label: 'Month 2', value: 5.1, display: '5.1%' },
        { label: 'Month 3', value: 6.8, display: '6.8%', accent: true },
      ],
      keywords: ['results', 'the numbers', 'reply rate', 'before and after'],
      notes: 'Sample data. Swap in a real client result before a live demo.',
    },
    {
      id: 'stack',
      kind: 'orbit',
      eyebrow: 'Fits your stack',
      title: 'Plugs into what you already use',
      items: ['Gmail', 'HubSpot', 'Slack', 'Calendar', 'Smartlead', 'Apollo'],
      keywords: ['your stack', 'plugs into', 'integrat', 'already use'],
      notes: 'Ask which of these they run. Nothing to rip out.',
    },
    {
      id: 'cta',
      kind: 'cta',
      eyebrow: 'Next step',
      title: 'Start with a two week pilot',
      body: 'We set it up on your domain, you approve every message, and you keep the pipeline.',
      keywords: ['next step', 'pilot', 'get you started', 'pricing'],
      notes: 'Stop talking after the ask. Toggle to conversation mode for Q and A.',
    },
  ],
};
