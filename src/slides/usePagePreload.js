import { useEffect } from 'react';

// Uploaded slides are pictures. Fetching this one's and the next two's ahead of
// time means their motion starts with everything already there.
export function usePagePreload(cues, index) {
  const list = (cues || []).slice(index, index + 3).flatMap((c) => (c?.variant === 'page' ? [c.extra?.page, c.extra?.bare] : [])).filter(Boolean).join(' ');
  useEffect(() => { list.split(' ').filter(Boolean).forEach((src) => { new Image().src = src; }); }, [list]);
}
