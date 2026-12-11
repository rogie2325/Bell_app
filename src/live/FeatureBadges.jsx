// A shower of Bell Live's features as bright pill badges behind the home
// screen. Decoration only: hidden from screen readers and never clickable.
import React from 'react';
import { Bell, Gamepad2, Heart, MessageCircle, Mic, Radio, Trophy, Users } from 'lucide-react';

const BADGES = [
  { Icon: Radio, label: 'Go live', bg: 'linear-gradient(135deg,#7c3aed,#a855f7)', at: { left: '-2%', top: '9%' }, r: -10 },
  { Icon: Heart, label: 'Reactions', bg: 'linear-gradient(135deg,#ef4444,#f97316)', at: { right: '-2%', top: '13%' }, r: 8 },
  { Icon: Trophy, label: 'Trivia', bg: 'linear-gradient(135deg,#0ea5e9,#22d3ee)', at: { left: '38%', top: '24%' }, r: -4 },
  { Icon: Gamepad2, label: 'Games', bg: 'linear-gradient(135deg,#06b6d4,#3b82f6)', at: { left: '4%', top: '38%' }, r: 6 },
  { Icon: Bell, label: 'Ring the bell', bg: 'linear-gradient(135deg,#f59e0b,#ec4899)', at: { right: '4%', top: '44%' }, r: -7 },
  { Icon: Users, label: 'Friends', bg: 'linear-gradient(135deg,#10b981,#06b6d4)', at: { left: '-1%', top: '62%' }, r: -5 },
  { Icon: Mic, label: 'Stage', bg: 'linear-gradient(135deg,#6366f1,#7c3aed)', at: { right: '-1%', top: '70%' }, r: 9 },
  { Icon: MessageCircle, label: 'Chat', bg: 'linear-gradient(135deg,#ec4899,#8b5cf6)', at: { left: '32%', top: '84%' }, r: 4 },
];

export default function FeatureBadges() {
  return (
    <div className="lx-badges" aria-hidden="true">
      {BADGES.map(({ Icon, label, bg, at, r }, i) => (
        <span key={label} className={`lx-bdg d${i % 3}`} style={{ ...at, background: bg, rotate: `${r}deg` }}>
          <Icon size={14} strokeWidth={2.6} />{label}
        </span>
      ))}
    </div>
  );
}
