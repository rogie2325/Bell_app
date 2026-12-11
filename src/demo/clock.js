const two = (n) => String(n).padStart(2, '0');
// Seconds as 4:05 or 1:04:05.
export const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(Math.floor(s) % 60)}` : `${Math.floor(s / 60)}:${two(Math.floor(s) % 60)}`);
