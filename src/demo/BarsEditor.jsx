// Bar chart editor: one row per bar with a name, a slider for the value (an
// exact number is optional), a star to highlight it, and chart-wide menus for
// how numbers read and the badge on the highlighted bar. No typing syntax.
import React, { useRef } from 'react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { BAR_FORMATS, formatBar, guessFormat } from './barFormat';
import { EASE, gsap, reduced, useGSAP } from './motion';

const BADGES = ['', 'Most picked', 'Best value', 'Recommended', 'Our pick', 'Fastest', 'Best result'];
const LABELS = ['Before', 'After', 'Today', 'In 90 days', 'Without us', 'With us', 'Start', 'Growth', 'Scale', 'Basic', 'Pro', 'Average'];
const MAX_BARS = 6;

// A slider range that leaves room above the largest bar, in round steps.
function niceMax(values) {
  const top = Math.max(10, ...values.map((v) => Number(v) || 0)) * 1.5;
  const mag = 10 ** Math.floor(Math.log10(top));
  return Math.ceil(top / mag) * mag;
}

export default function BarsEditor({ items = [], onChange }) {
  const fmt = guessFormat(items);
  const max = niceMax(items.map((b) => b.value));
  const step = fmt === 'pct' || fmt === 'x' || fmt === 'hrs' ? (max <= 20 ? 0.1 : 1) : max <= 20 ? 0.5 : max >= 10000 ? 50 : max >= 1000 ? 10 : 1;
  const badge = items.find((b) => b.accent)?.badge || '';

  const write = (next, f = fmt) => onChange(next.map((b) => ({ ...b, display: formatBar(b.value, f) })));
  const setBar = (i, patch) => write(items.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  // one highlighted bar at a time; it carries the chart's badge
  const star = (i) => write(items.map((b, j) => ({ ...b, accent: j === i ? !b.accent : false, badge: j === i && !b.accent ? badge : '' })));
  // a new bar row slides in, and the star springs when the highlight moves
  const ref = useRef(null);
  const was = useRef(null);
  const accent = items.findIndex((b) => b.accent);
  useGSAP(() => {
    const last = was.current;
    was.current = { n: items.length, accent };
    const el = ref.current;
    if (!el || !last || reduced()) return;
    const rows = el.querySelectorAll('.bd-bar-row');
    if (items.length > last.n) {
      gsap.fromTo([...rows].slice(last.n), { autoAlpha: 0, x: -16 }, { autoAlpha: 1, x: 0, duration: 0.5, ease: EASE.out, stagger: 0.05, clearProps: 'opacity,visibility,transform' });
    }
    const star = accent !== last.accent && accent >= 0 && rows[accent]?.querySelector('.bd-bar-star');
    if (star) {
      gsap.fromTo(star, { scale: 0.6, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.6, ease: 'back.out(2.6)', overwrite: 'auto', clearProps: 'transform' });
    }
  }, { dependencies: [items.length, accent], scope: ref });

  const add = () => write([...items, { label: LABELS.find((l) => !items.some((b) => b.label === l)) || `Bar ${items.length + 1}`, value: Math.round(max / 3), display: '', accent: false, badge: '' }]);

  return (
    <div ref={ref} className="bd-bars">
      <div className="bd-bars-top">
        <label className="bd-bars-menu">
          <span>Numbers as</span>
          <select className="bd-select" value={fmt} onChange={(e) => write(items, e.target.value)} aria-label="How numbers read">
            {BAR_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <label className="bd-bars-menu">
          <span>Badge</span>
          <select className="bd-select" value={badge} disabled={!items.some((b) => b.accent)} onChange={(e) => write(items.map((b) => ({ ...b, badge: b.accent ? e.target.value : '' })))}
            aria-label="Badge on the highlighted bar" title={items.some((b) => b.accent) ? undefined : 'Star a bar first'}>
            {BADGES.map((b) => <option key={b} value={b}>{b || 'No badge'}</option>)}
          </select>
        </label>
      </div>

      <datalist id="bd-bar-labels">{LABELS.map((l) => <option key={l} value={l} />)}</datalist>
      {items.map((b, i) => (
        <div className="bd-bar-row" key={i}>
          <input className="bd-input bd-bar-label" list="bd-bar-labels" value={b.label || ''} maxLength={20} placeholder="Name" aria-label={`Bar ${i + 1} name`}
            onChange={(e) => setBar(i, { label: e.target.value })} />
          <input className="bd-bar-slider" type="range" min="0" max={max} step={step} value={Number(b.value) || 0} aria-label={`${b.label || `Bar ${i + 1}`} value`}
            onChange={(e) => setBar(i, { value: Number(e.target.value) })} style={{ '--fill': `${((Number(b.value) || 0) / max) * 100}%` }} />
          <input className="bd-input bd-bar-num" type="number" min="0" step={step} value={Number(b.value) || 0} aria-label={`${b.label || `Bar ${i + 1}`} exact value`}
            onChange={(e) => setBar(i, { value: Math.max(0, Number(e.target.value) || 0) })} title={formatBar(b.value, fmt)} />
          <button type="button" className={`bd-icon bd-bar-star ${b.accent ? 'on' : ''}`} onClick={() => star(i)} aria-pressed={Boolean(b.accent)} aria-label={b.accent ? 'Remove highlight' : 'Highlight this bar'} title={b.accent ? 'Highlighted' : 'Highlight'}>
            <Star size={15} fill={b.accent ? 'currentColor' : 'none'} />
          </button>
          <button type="button" className="bd-icon" onClick={() => write(items.filter((_, j) => j !== i))} aria-label={`Remove ${b.label || 'bar'}`} title="Remove"><Trash2 size={15} /></button>
        </div>
      ))}
      {items.length < MAX_BARS && (
        <button type="button" className="bd-pill small bd-bars-add" onClick={add}><Plus size={14} /> Add bar</button>
      )}
    </div>
  );
}
