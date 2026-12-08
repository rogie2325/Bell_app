// A textarea that grows with its content, so long text (often AI-filled) is
// fully visible. If a stylesheet caps its height, it scrolls inside the field.
import React, { forwardRef, useCallback, useLayoutEffect, useRef } from 'react';

const AutoTextarea = forwardRef(function AutoTextarea({ value, rows = 2, style, ...props }, outerRef) {
  const inner = useRef(null);
  const setRef = useCallback((el) => {
    inner.current = el;
    if (typeof outerRef === 'function') outerRef(el);
    else if (outerRef) outerRef.current = el;
  }, [outerRef]);
  const fit = useCallback(() => {
    const el = inner.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
    // when CSS caps the height, scroll inside the field rather than hiding the rest
    el.style.overflowY = el.scrollHeight > el.clientHeight + 2 ? 'auto' : 'hidden';
  }, []);
  useLayoutEffect(fit, [value, fit]);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    // re-fit when the width changes (wrapping changes the height)
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; fit(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);
  return <textarea ref={setRef} rows={rows} value={value} style={{ ...style, resize: 'none', overflowX: 'hidden' }} {...props} />;
});

export default AutoTextarea;
