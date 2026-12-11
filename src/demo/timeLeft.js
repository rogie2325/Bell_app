// Time left until a moment (the end of the free trial).
import { useEffect, useState } from 'react';

export const two = (n) => String(n).padStart(2, '0');

// { days, hours, minutes, seconds }, or null once it has passed (or is not known yet).
export function useTimeLeft(until) {
  const end = Date.parse(until);
  const [now, setNow] = useState(Date.now);
  const over = !(now < end);
  useEffect(() => {
    if (over) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [over]);
  if (over) return null;
  const s = Math.floor((end - now) / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
}

// "14 days" counting today, then "14:05:09" through the last day.
export const shortLeft = ({ days, hours, minutes, seconds }) => (days > 0 ? `${days + 1} days` : `${two(hours)}:${two(minutes)}:${two(seconds)}`);
