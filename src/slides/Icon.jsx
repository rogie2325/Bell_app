// Renders an icon id from the AI vocabulary: a lucide outline ("Rocket") or a
// real brand logo ("brand:instagram") in its own color.
import React from 'react';
import { BRAND, LUCIDE } from './icons';

export default function Icon({ id, size, color, strokeWidth = 2, style }) {
  if (typeof id === 'string' && id.startsWith('brand:')) {
    const b = Object.hasOwn(BRAND, id.slice(6)) ? BRAND[id.slice(6)] : null;
    if (b) {
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" style={style} aria-hidden="true">
          <path d={b.path} fill={`#${b.hex}`} />
        </svg>
      );
    }
  }
  // own keys only: an id like "constructor" must fall back, not resolve to Object.prototype
  const C = (typeof id === 'string' && Object.hasOwn(LUCIDE, id) && LUCIDE[id]) || LUCIDE.Sparkles;
  return <C size={size} color={color} strokeWidth={strokeWidth} style={style} aria-hidden="true" />;
}
