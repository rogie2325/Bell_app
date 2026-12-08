// Text input with a live-filtered suggestion menu. Free text is allowed;
// suggestions are a shortcut, never a restriction.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import FloatingList from './FloatingList';

const norm = (s) => s.toLowerCase().trim();

function Highlight({ text, query }) {
  const q = norm(query);
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

export default function Combobox({ value, onChange, options, placeholder, className = '' }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const id = useId();

  const matches = useMemo(() => {
    const q = norm(value || '');
    if (!q) return options.slice(0, 50);
    const starts = options.filter((o) => norm(o).startsWith(q));
    const contains = options.filter((o) => !norm(o).startsWith(q) && norm(o).includes(q));
    return [...starts, ...contains].slice(0, 50);
  }, [value, options]);

  useEffect(() => { setActive(0); }, [value]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target) && !e.target.closest?.('.bd-float')) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const pick = (v) => { onChange(v); setOpen(false); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, matches.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && open && matches[active]) { e.preventDefault(); pick(matches[active]); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'Tab') setOpen(false);
  };
  const showList = open && matches.length > 0 && !(matches.length === 1 && norm(matches[0]) === norm(value || ''));

  return (
    <div className="bd-combo" ref={wrapRef}>
      <input
        className={`bd-input ${className}`}
        placeholder={placeholder}
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${id}-${active}` : undefined}
      />
      <button type="button" className="bd-combo-toggle" tabIndex={-1} aria-label={`Show ${placeholder} options`} onClick={() => setOpen((o) => !o)}>
        <ChevronDown size={16} />
      </button>
      {showList && (
        <FloatingList anchorRef={wrapRef}>
        <ul className="bd-combo-list" id={`${id}-list`} role="listbox" ref={listRef}>
          {matches.map((o, i) => (
            <li key={o} id={`${id}-${i}`} role="option" aria-selected={i === active}
              className={i === active ? 'active' : ''} onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}>
              <span><Highlight text={o} query={value || ''} /></span>
              {norm(o) === norm(value || '') && <Check size={14} />}
            </li>
          ))}
        </ul>
        </FloatingList>
      )}
    </div>
  );
}
