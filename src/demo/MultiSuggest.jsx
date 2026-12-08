// Textarea with a dropdown of common answers. Each picked answer becomes its
// own line; picking it again removes it. Typing on the last line filters.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import AutoTextarea from './AutoTextarea';
import FloatingList from './FloatingList';

const norm = (s) => s.toLowerCase().trim();

export default function MultiSuggest({ value, onChange, options, placeholder, className = '', rows = 2 }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef(null);
  const listRef = useRef(null);

  const lines = useMemo(() => (value || '').split('\n'), [value]);
  const chosen = useMemo(() => new Set(lines.map(norm).filter(Boolean)), [lines]);
  const draft = lines[lines.length - 1] || '';
  const draftIsOption = options.some((o) => norm(o) === norm(draft));
  const q = draftIsOption ? '' : norm(draft);
  const matches = useMemo(() => (q ? options.filter((o) => norm(o).includes(q)) : options), [q, options]);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!wrapRef.current?.contains(e.target) && !e.target.closest?.('.bd-float')) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  useEffect(() => { listRef.current?.children[active + 1]?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const toggle = (opt) => {
    if (chosen.has(norm(opt))) {
      onChange(lines.filter((l) => norm(l) !== norm(opt)).join('\n'));
      return;
    }
    const kept = q ? lines.slice(0, -1) : lines.filter((l) => l.trim());
    onChange([...kept.filter((l) => l.trim()), opt].join('\n'));
  };

  const onKey = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && q && matches[active]) { e.preventDefault(); toggle(matches[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="bd-combo multi" ref={wrapRef}>
      <AutoTextarea
        className={`bd-input ${className}`}
        rows={rows}
        placeholder={placeholder}
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        aria-expanded={open}
      />
      {open && matches.length > 0 && (
        <FloatingList anchorRef={wrapRef}>
        <ul className="bd-combo-list" ref={listRef} role="listbox" aria-multiselectable="true">
          <li className="bd-combo-hint" aria-hidden="true">Common answers, pick any</li>
          {matches.map((o, i) => {
            const on = chosen.has(norm(o));
            return (
              <li key={o} role="option" aria-selected={on} className={`${i === active ? 'active' : ''} ${on ? 'on' : ''}`}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); toggle(o); }}>
                <span>{o}</span>
                {on ? <Check size={14} /> : <Plus size={14} className="bd-combo-add" />}
              </li>
            );
          })}
        </ul>
        </FloatingList>
      )}
    </div>
  );
}
