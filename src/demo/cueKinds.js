// Cue kinds shown in the studio: label and icon for each visual.
import { BarChart3, Flag, Hash, Orbit, Type, Workflow } from 'lucide-react';

export const KIND_LABELS = { title: 'Title', stat: 'Big number', flow: 'Steps', bars: 'Bar chart', orbit: 'Connections', cta: 'Call to action' };
export const KIND_ICONS = { title: Type, stat: Hash, flow: Workflow, bars: BarChart3, orbit: Orbit, cta: Flag };

// One line per visual, so the picker says what the slide will actually do.
export const KIND_HINTS = {
  title: 'Your headline animates in on its own. Best for a big idea.',
  stat: 'One number counts up to your figure, with a line saying what it measures.',
  flow: 'Your steps appear one by one, joined by a line.',
  bars: 'Bars grow to compare results, like before and after.',
  orbit: 'The tools you connect to circle your logo.',
  cta: 'Closes the call with your next step on a button that gets clicked.',
};
