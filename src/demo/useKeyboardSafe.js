// Keeps a centered sheet above the phone keyboard. iOS Safari does not shrink
// fixed elements when the keyboard opens, so we follow window.visualViewport:
// --vv-top and --vv-h on <html> give the part of the screen still visible, and
// the focused field is scrolled into view inside the sheet.
import { useEffect } from 'react';

export default function useKeyboardSafe(sheetRef) {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!vv) return;
        root.style.setProperty('--vv-top', `${vv.offsetTop}px`);
        root.style.setProperty('--vv-h', `${vv.height}px`);
        root.toggleAttribute('data-kb', window.innerHeight - vv.height > 120);
      });
    };
    const onFocus = (e) => {
      const el = e.target;
      if (!sheetRef.current?.contains(el) || !el.matches?.('input, textarea, select')) return;
      // wait for the keyboard to finish opening, then bring the field (and the
      // hint under it) into the visible part of the sheet
      setTimeout(() => {
        const target = el.closest('label')?.nextElementSibling?.matches?.('p') ? el.closest('label').nextElementSibling : el;
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 320);
    };
    sync();
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    document.addEventListener('focusin', onFocus);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      document.removeEventListener('focusin', onFocus);
      root.style.removeProperty('--vv-top');
      root.style.removeProperty('--vv-h');
      root.removeAttribute('data-kb');
    };
  }, [sheetRef]);
}
