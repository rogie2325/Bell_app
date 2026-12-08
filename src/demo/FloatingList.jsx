// Renders a dropdown in a portal, anchored under its field (or above it when
// there is no room below), so a menu is never clipped by the card it sits in
// and never makes that card scroll.
import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export default function FloatingList({ anchorRef, maxHeight = 240, gap = 6, children }) {
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - gap - 12;
      const above = r.top - gap - 12;
      const up = below < Math.min(maxHeight, 170) && above > below;
      setPos({
        left: r.left, width: r.width, maxHeight: Math.max(96, Math.min(maxHeight, up ? above : below)),
        ...(up ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    if (ro && anchorRef.current) ro.observe(anchorRef.current);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      ro?.disconnect();
    };
  }, [anchorRef, maxHeight, gap]);
  if (!pos) return null;
  return createPortal(<div className="bd-float" style={{ position: 'fixed', zIndex: 90, ...pos }}>{children}</div>, document.body);
}
