import React from 'react';
import { Sparkles } from 'lucide-react';
import { REACTIONS, reactionKey } from './reactions';

export default function ReactionIcon({ value, size = 20, className = '' }) {
  const r = REACTIONS.find((x) => x.key === reactionKey(value)) || { Icon: Sparkles, color: '#a78bfa' };
  const { Icon } = r;
  return <Icon size={size} className={className} color={r.color} fill={r.key === 'heart' ? r.color : 'none'} aria-hidden="true" />;
}
