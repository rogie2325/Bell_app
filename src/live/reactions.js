// The same five reactions as a Bell call (demo/LiveLayer.jsx), so a reaction
// looks and moves the same in a live as it does in a call.
import { CircleHelp, Heart, Laugh, PartyPopper, ThumbsUp } from 'lucide-react';

export const REACTIONS = [
  { id: 'up', Icon: ThumbsUp, label: 'Thumbs up', color: '#6366f1' },
  { id: 'love', Icon: Heart, label: 'Love it', color: '#ef4444' },
  { id: 'party', Icon: PartyPopper, label: 'Celebrate', color: '#f59e0b' },
  { id: 'laugh', Icon: Laugh, label: 'Ha', color: '#10b981' },
  { id: 'ask', Icon: CircleHelp, label: 'I have a question', color: '#0ea5e9' },
];
export const REACTION = Object.fromEntries(REACTIONS.map((r) => [r.id, r]));
