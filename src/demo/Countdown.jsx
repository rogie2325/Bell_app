// The free trial's clock.
import React from 'react';
import { two, useTimeLeft } from './timeLeft';

export function Countdown({ until }) {
  const left = useTimeLeft(until);
  if (!left) return null;
  return (
    <div className="cd-clock" role="timer" aria-live="off" aria-label={`${left.days} days, ${left.hours} hours and ${left.minutes} minutes of free trial left`}>
      {Object.entries(left).map(([unit, n]) => <span key={unit} aria-hidden="true"><b>{unit === 'days' ? n : two(n)}</b><small>{unit}</small></span>)}
    </div>
  );
}
