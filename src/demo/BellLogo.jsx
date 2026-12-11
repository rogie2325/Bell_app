import React, { useId } from 'react';
import './bell-logo.css';

// Bell's mark: the blue bell from public/brand/bell-mark.svg, drawn inline so its
// body and clapper can swing. It rings once every few seconds; `constant` keeps it ringing.
export default function BellLogo({ size = 34, className = '', animated = true, constant = false }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <span className={`bell-logo ${animated ? 'ringing' : ''} ${constant ? 'constant' : ''} ${className}`} style={{ width: size, height: size }} aria-label="Bell" role="img">
      <svg viewBox="0 0 24 24" width="100%" height="100%" focusable="false" aria-hidden="true">
        <defs>
          <linearGradient id={`g${id}`} x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stopColor="#7C3AED" /><stop offset="1" stopColor="#06B6D4" /></linearGradient>
          <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" /><stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></linearGradient>
        </defs>
        <g className="bell-logo-swing">
          <path d="M12 2.2a6.4 6.4 0 0 0-6.4 6.4c0 6.8-2.9 8.9-2.9 8.9h18.6s-2.9-2.1-2.9-8.9A6.4 6.4 0 0 0 12 2.2Z" fill={`url(#g${id})`} />
          <path d="M12 3.4a5.2 5.2 0 0 0-5.2 5.2c0 1.2-.1 2.3-.3 3.2 2.2-3.6 5.3-5.6 9.8-6.2A5.2 5.2 0 0 0 12 3.4Z" fill={`url(#s${id})`} />
          <path className="bell-logo-clap" d="M9.6 19.6a2.6 2.6 0 0 0 4.8 0Z" fill={`url(#g${id})`} />
        </g>
      </svg>
    </span>
  );
}
