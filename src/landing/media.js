// The walkthrough recording: its length (ffprobe says 59.2 s) and whether the
// connection asks us to save data (then the video never autoplays).
export const SECONDS = 59;

export const saveData = () => {
  const c = typeof navigator !== 'undefined' ? navigator.connection : null;
  return Boolean(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
};
