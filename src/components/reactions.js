import { Flame, Heart, Laugh, ThumbsUp } from 'lucide-react';

// Reactions travel between participants as plain keys and render as icons.
// Older clients sent emoji characters; those map to the same keys.
export const REACTIONS = [
  { key: 'heart', label: 'Love it', Icon: Heart, color: '#f472b6' },
  { key: 'fire', label: 'Fire', Icon: Flame, color: '#fb923c' },
  { key: 'like', label: 'Like', Icon: ThumbsUp, color: '#60a5fa' },
  { key: 'laugh', label: 'Funny', Icon: Laugh, color: '#facc15' },
];

const LEGACY = {
  '❤️': 'heart', '❤': 'heart', '😍': 'heart',
  '🔥': 'fire', '👍': 'like', '😂': 'laugh',
};

export const reactionKey = (value) => {
  if (REACTIONS.some((r) => r.key === value)) return value;
  return LEGACY[value] || 'heart';
};
