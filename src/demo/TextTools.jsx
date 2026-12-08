// Text styling for any text on a slide, like a design tool's type panel:
// font, weight and line height on the first row; italic, all caps, alignment
// and letter spacing on the second. Two compact rows so the card never scrolls.
import React from 'react';
import { AlignCenter, AlignLeft, AlignRight, CaseUpper, Italic, Type } from 'lucide-react';
import { TEXT_FONTS, TEXT_LEADING, TEXT_WEIGHTS } from '../presentation/look';

export default function TextTools({ value = {}, onChange, base = [{ id: '', label: 'Template font' }], defaultAlign = '' }) {
  const fonts = [...base, ...TEXT_FONTS];
  const track = value.track || 0;
  const align = value.align || defaultAlign;
  return (
    <section className="bd-cz-sec bd-type" aria-label="Text style">
      <div className="bd-type-row">
        <span className="bd-cz-label"><Type size={14} /> Type</span>
        <select className="bd-select bd-type-font" value={value.font || ''} aria-label="Font" onChange={(e) => onChange({ font: e.target.value || null })}>
          {fonts.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
        <select className="bd-select" value={value.weight || ''} aria-label="Weight" onChange={(e) => onChange({ weight: Number(e.target.value) || null })}>
          <option value="">Weight</option>
          {TEXT_WEIGHTS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
        </select>
        <select className="bd-select" value={value.lh || ''} aria-label="Line height" onChange={(e) => onChange({ lh: Number(e.target.value) || null })}>
          <option value="">Lines</option>
          {TEXT_LEADING.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
      </div>
      <div className="bd-type-row">
        <div className="bd-type-toggles" role="group" aria-label="Style">
          <button type="button" className={value.italic ? 'on' : ''} aria-pressed={Boolean(value.italic)} onClick={() => onChange({ italic: !value.italic })} title="Italic"><Italic size={14} /></button>
          <button type="button" className={value.upper ? 'on' : ''} aria-pressed={Boolean(value.upper)} onClick={() => onChange({ upper: !value.upper })} title="All caps"><CaseUpper size={15} /></button>
        </div>
        <div className="bd-type-toggles" role="radiogroup" aria-label="Alignment">
          {[['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]].map(([a, Icon]) => (
            <button type="button" key={a} role="radio" aria-checked={align === a} className={align === a ? 'on' : ''} onClick={() => onChange({ align: align === a && !defaultAlign ? null : a })} title={`Align ${a}`}><Icon size={14} /></button>
          ))}
        </div>
        <label className="bd-type-track" title="Letter spacing">
          <span>Spacing</span>
          <input className="bd-bar-slider" type="range" min="-0.08" max="0.4" step="0.01" value={track} aria-label="Letter spacing"
            style={{ '--fill': `${((track + 0.08) / 0.48) * 100}%` }} onChange={(e) => onChange({ track: Number(e.target.value) || null })} />
        </label>
      </div>
    </section>
  );
}
