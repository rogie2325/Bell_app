// The deck the apps show before a presenter signs in: the landing's fictional
// Acme pitch to Northwind Roofing, with presenter notes. Notes stay in the
// panel; the stage only ever gets the public deck.
import { cues, collab, theme, chrome } from '../landing/exampleDeck';
import { sanitizeDeck } from '../presentation/publicDeck';

const NOTES = {
  t: 'Open with Dana\'s goal: more booked inspections without more office hours.',
  f: 'Walk the four steps. Pause on follow up, it is where they lose leads today.',
  o: 'Everything happens in this one call. Ask which part matters most to them.',
  p: 'Lead with Growth. If price comes up, offer the Pilot first.',
  b: 'Ask Dana to pick a time while everyone is still here.',
};

export const GUEST = chrome.guestName;

export const SAMPLE = {
  key: 'sample',
  title: 'Sample: Acme for Northwind',
  publicDeck: sanitizeDeck({ title: 'Acme for Northwind Roofing', cues, theme, collab, mode: 'creativity' }),
  notes: cues.map((c) => NOTES[c.id] || ''),
  keywords: cues.map(() => []),
};

// A saved Bell deck row, as the panel uses it.
export function fromRow(row) {
  const raw = row.deck || {};
  const list = Array.isArray(raw.cues) ? raw.cues : [];
  return {
    key: row.id,
    id: row.id,
    title: row.title || 'Untitled demo',
    publicDeck: sanitizeDeck({ ...raw, title: row.title }),
    notes: list.map((c) => (typeof c?.notes === 'string' ? c.notes : '')),
    keywords: list.map((c) => (Array.isArray(c?.keywords) ? c.keywords : [])),
    brief: row.brief,
    prospect: row.prospect,
  };
}

// Bella's sample answers for the quick asks on the sample deck.
export const QUICK = [
  { id: 'price', label: 'Price pushback', ask: 'They pushed back on price. What do I say?', answer: 'Offer the two week Pilot at $500. It lets Dana prove the booked inspections before Growth.' },
  { id: 'next', label: 'Next question', ask: 'What should I ask next?', answer: 'Ask: how many inspection requests go unanswered in a busy week?' },
  { id: 'sum', label: 'Sum up needs', ask: 'Summarize what they care about so far', answer: 'Dana wants more booked inspections, faster follow up and one report a week.' },
];
