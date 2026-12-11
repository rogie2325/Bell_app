// The deck the meeting apps show until a presenter signs in to Bell: the
// landing's fictional Acme pitch to Northwind Roofing, with presenter notes.
// Notes stay in the panel; the stage only ever gets the public cue.
import { cues, slideProps, collab, theme, chrome } from '../landing/exampleDeck';

const NOTES = {
  t: 'Open with Dana\'s goal: more booked inspections without more office hours.',
  f: 'Walk the four steps. Pause on follow up, it is where they lose leads today.',
  o: 'Everything happens in this one call. Ask which part matters most to them.',
  p: 'Lead with Growth. If price comes up, offer the Pilot first.',
  b: 'Ask Dana to pick a time while everyone is still here.',
};

export const SAMPLE = {
  title: 'Acme for Northwind Roofing',
  collab,
  theme,
  guestName: chrome.guestName,
  cues: cues.map((c) => ({ id: c.id, title: c.title, kind: c.kind, notes: NOTES[c.id] || '' })),
};

export const stageProps = (index) => {
  const cue = cues[Math.max(0, Math.min(cues.length - 1, index))];
  return slideProps(cue.id);
};

// Bella's sample answers for the quick asks, until the presenter signs in.
export const QUICK = [
  { id: 'price', label: 'Price pushback', answer: 'Offer the two week Pilot at $500. It lets Dana prove the booked inspections before Growth.' },
  { id: 'next', label: 'Next question', answer: 'Ask: how many inspection requests go unanswered in a busy week?' },
  { id: 'sum', label: 'Sum up needs', answer: 'Dana wants more booked inspections, faster follow up and one report a week.' },
];
