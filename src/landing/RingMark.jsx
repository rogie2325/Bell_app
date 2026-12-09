// The Bell mark as inline SVG (same paths and gradient as public/brand/bell-mark.svg),
// with the clapper in its own group so it can swing, and three hairline rings
// behind it for the ring moments (see ringBell in anim.js).
import React, { forwardRef, useId } from 'react';

const RingMark = forwardRef(function RingMark({ size = 28, className = '' }, ref) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <span ref={ref} className={`rm ${className}`.trim()} style={{ width: size, height: size }} aria-hidden="true">
      <span className="rm-ring" />
      <span className="rm-ring" />
      <span className="rm-ring" />
      <svg viewBox="0 0 24 24" width={size} height={size} focusable="false">
        <defs>
          <linearGradient id={`g${id}`} x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0" stopColor="#7C3AED" />
            <stop offset="1" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g transform="translate(0 -0.4)">
          <g className="rm-body">
            <path d="M12 2.2a6.4 6.4 0 0 0-6.4 6.4c0 6.8-2.9 8.9-2.9 8.9h18.6s-2.9-2.1-2.9-8.9A6.4 6.4 0 0 0 12 2.2Z" fill={`url(#g${id})`} />
            <path d="M12 3.4a5.2 5.2 0 0 0-5.2 5.2c0 1.2-.1 2.3-.3 3.2 2.2-3.6 5.3-5.6 9.8-6.2A5.2 5.2 0 0 0 12 3.4Z" fill={`url(#s${id})`} />
          </g>
          <g className="rm-clap">
            <path d="M9.6 19.6a2.6 2.6 0 0 0 4.8 0Z" fill={`url(#g${id})`} />
          </g>
        </g>
      </svg>
    </span>
  );
});

export default RingMark;
