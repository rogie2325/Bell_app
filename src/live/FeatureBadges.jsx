// Bell Live's features as bright pill badges raining down behind the home
// screen in an endless loop. Decoration only: hidden from screen readers,
// never clickable, and still for people who turn motion off.
import React from 'react';
import { Bell, Gamepad2, Heart, MessageCircle, Mic, Radio, Trophy, Users } from 'lucide-react';

const BADGES = [
  { Icon: Radio, label: 'Go live', bg: 'linear-gradient(135deg,#7c3aed,#a855f7)' },
  { Icon: Heart, label: 'Reactions', bg: 'linear-gradient(135deg,#ef4444,#f97316)' },
  { Icon: Trophy, label: 'Trivia', bg: 'linear-gradient(135deg,#0ea5e9,#22d3ee)' },
  { Icon: Gamepad2, label: 'Games', bg: 'linear-gradient(135deg,#06b6d4,#3b82f6)' },
  { Icon: Bell, label: 'Ring the bell', bg: 'linear-gradient(135deg,#f59e0b,#ec4899)' },
  { Icon: Users, label: 'Friends', bg: 'linear-gradient(135deg,#10b981,#06b6d4)' },
  { Icon: Mic, label: 'Stage', bg: 'linear-gradient(135deg,#6366f1,#7c3aed)' },
  { Icon: MessageCircle, label: 'Chat', bg: 'linear-gradient(135deg,#ec4899,#8b5cf6)' },
];
// two waves of the eight, each at its own column, speed, start and tilt
const LANES = [-3, 74, 34, 6, 62, 18, 80, 44, 52, 2, 70, 26, 86, 12, 40, 58];
const RAIN = LANES.map((left, i) => ({
  ...BADGES[i % BADGES.length],
  key: i,
  left: `${left}%`,
  secs: 8 + ((i * 7) % 5),
  delay: -((i * 1.37) % 11),
  tilt: ((i * 5) % 19) - 9,
  rest: `${(i * 23) % 92}%`, // where it sits, still, when motion is off
}));

export default function FeatureBadges() {
  return (
    <div className="lx-badges" aria-hidden="true">
      {RAIN.map(({ Icon, label, bg, key, left, secs, delay, tilt, rest }) => (
        <span key={key} className="lx-bdg" style={{ left, '--rest': rest, background: bg, rotate: `${tilt}deg`, animationDuration: `${secs}s`, animationDelay: `${delay}s` }}>
          <Icon size={14} strokeWidth={2.6} />{label}
        </span>
      ))}
    </div>
  );
}
