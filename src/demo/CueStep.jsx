// Step 4 of the studio: edit one cue at a time so the card never scrolls.
// Numbered pills switch cues (synced with the preview filmstrip), and tabs
// show one group of fields at a time.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft, ArrowRight, AudioLines, Layers, Palette, Pencil, Plus, Redo2, Undo2, Shapes, Sparkles, StickyNote, Trash2, Type, Wand2, X,
} from 'lucide-react';
import AutoTextarea from './AutoTextarea';
import SlideStyle from './SlideStyle';
import LayersPanel from './LayersPanel';
import BarsEditor from './BarsEditor';
import { BookingFields, ButtonText, CompareField, PricingFields, StylePicker, TimelineField } from './StyleFields';
import { editLabel, extraFor } from './styleSeeds';
import { seedFor, variantOf } from '../presentation/variants';
import { KIND_HINTS, KIND_ICONS, KIND_LABELS } from './cueKinds';
import { DUR, EASE, gsap, magnetic, reduced, useGSAP } from './motion';
import './motion-editor.css';

// Motion end states are the natural layout, so these only run when motion is
// allowed and leave no inline styles behind.
const CLEAR = 'opacity,visibility,transform';
const tick = (el, from = 0.82) => el && gsap.fromTo(el, { scale: from }, { scale: 1, duration: 0.5, ease: 'back.out(2.6)', overwrite: 'auto', clearProps: 'transform' });

const csv = (arr) => (arr || []).join(', ');
const fromCsv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
// One item per line, so an item can contain commas ("Keep winners, replace the rest").
const toLines = (arr) => (arr || []).join('\n');
const fromLines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);

// Text the closer is typing for a list field. The raw text is kept as typed
// (trailing commas, spaces and new lines included) and only the parsed list
// goes up. It resets when the list changes from outside: another cue, an AI
// rebuild, or the example bars button.
function useRawText(value, format) {
  const key = JSON.stringify(value ?? null);
  const [state, setState] = useState(() => ({ raw: format(value), key }));
  let { raw } = state;
  if (state.key !== key) {
    raw = format(value);
    setState({ raw, key });
  }
  const update = (text, parsed) => setState({ raw: text, key: JSON.stringify(parsed ?? null) });
  return [raw, update];
}

function ListField({ value, onChange, format, parse, multiline = false, rows = 3, ...props }) {
  const [raw, setRaw] = useRawText(value, format);
  const change = (e) => {
    const parsed = parse(e.target.value);
    setRaw(e.target.value, parsed);
    onChange(parsed);
  };
  return multiline
    ? <AutoTextarea className="bd-input" rows={rows} value={raw} onChange={change} {...props} />
    : <input className="bd-input" value={raw} onChange={change} {...props} />;
}

const TABS = [
  { id: 'words', label: 'Words', Icon: Type },
  { id: 'visual', label: 'Animation', Icon: Shapes },
  { id: 'design', label: 'Design', Icon: Palette },
  { id: 'layers', label: 'Layers', Icon: Layers },
  { id: 'notes', label: 'Notes', Icon: StickyNote },
  { id: 'voice', label: 'Voice', Icon: AudioLines },
];
const TAB_AT = Object.fromEntries(TABS.map((t, n) => [t.id, n]));

function KindIcon({ kind, size = 15 }) {
  const Icon = KIND_ICONS[kind] || Type;
  return <Icon size={size} />;
}

export function BriefModal({ value, onChange, onClose }) {
  const modalRef = useRef(null);
  const doneRef = useRef(null);
  // the card settles in, and Done leans toward the pointer and presses in
  useGSAP((_ctx, contextSafe) => {
    if (reduced()) return undefined;
    gsap.fromTo(modalRef.current, { autoAlpha: 0, scale: 0.96 }, { autoAlpha: 1, scale: 1, duration: DUR.md, ease: EASE.out, clearProps: CLEAR });
    const btn = doneRef.current;
    const unMagnet = magnetic(btn);
    const press = contextSafe(() => gsap.to(btn, { scale: 0.96, duration: DUR.xs, ease: EASE.soft }));
    const release = contextSafe(() => gsap.to(btn, { scale: 1, duration: DUR.sm, ease: EASE.spring }));
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    return () => {
      unMagnet();
      btn.removeEventListener('pointerdown', press);
      btn.removeEventListener('pointerup', release);
      btn.removeEventListener('pointerleave', release);
    };
  }, { scope: modalRef });
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={modalRef} className="bd-modal" role="dialog" aria-modal="true" aria-label="What the live assistant knows">
        <header>
          <span className="bd-modal-icon"><Sparkles size={16} /></span>
          <div>
            <strong>What the live assistant knows</strong>
            <span className="bd-muted small">Only you see this. The assistant uses it to answer you during the call.</span>
          </div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>
        <AutoTextarea className="bd-input bd-modal-text" rows={6} value={value} onChange={(e) => onChange(e.target.value)} />
        <button ref={doneRef} type="button" className="bd-pill primary" onClick={onClose}>Done</button>
      </div>
    </div>,
    document.body,
  );
}

export default function CueStep({ cues, selected, setSelected, onChange, onMove, onDelete, onAdd, mode, brand, piece, lastPiece, onPiece, designAsk, thumbFor, onUndo, onRedo, canUndo, canRedo, picks = [], context = {} }) {
  const [tab, setTab] = useState('words');
  // the Animation tab shows type and style first; the chosen style's fields open on request
  const [editing, setEditing] = useState(false);
  // clicking the slide preview (or Customize) opens the Design tab
  useEffect(() => { if (designAsk) setTab('design'); }, [designAsk]);
  const [confirmDel, setConfirmDel] = useState(false);
  const i = Math.max(0, Math.min(selected, cues.length - 1));
  const cue = cues[i];
  useEffect(() => { setConfirmDel(false); setEditing(false); }, [i]);

  // ---- motion (keyed to real changes: tab, cue, type, a cue added) ----
  const root = useRef(null);
  const tabsRef = useRef(null);
  const glideRef = useRef(null);
  const panelRef = useRef(null);
  const glideAt = useRef(null);
  const panelAt = useRef(null);
  const headAt = useRef(null);
  const hasCue = Boolean(cue);

  // the white tab highlight glides to the chosen tab; it sits behind the
  // buttons, so the row never changes size
  const placeGlide = (animate) => {
    const list = tabsRef.current;
    const glide = glideRef.current;
    const btn = list?.querySelector('button.on');
    if (!glide || !btn) return;
    gsap.set(glide, { width: btn.offsetWidth });
    if (animate && !reduced()) gsap.to(glide, { x: btn.offsetLeft, duration: 0.5, ease: EASE.out, overwrite: 'auto' });
    else gsap.set(glide, { x: btn.offsetLeft, overwrite: true });
  };
  useGSAP(() => {
    const moved = glideAt.current !== null && glideAt.current !== tab;
    glideAt.current = tab;
    placeGlide(moved);
  }, { dependencies: [tab, hasCue], scope: root });
  useGSAP((_ctx, contextSafe) => {
    const list = tabsRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(contextSafe(() => placeGlide(false)));
    ro.observe(list);
    return () => ro.disconnect();
  }, { dependencies: [hasCue], scope: root });

  // tab content slides in from the side it came from
  useGSAP(() => {
    const last = panelAt.current;
    panelAt.current = { tab, i, editing };
    const el = panelRef.current;
    if (!el || !last || reduced()) return;
    if (last.tab === tab && last.i === i && last.editing === editing) return;
    let dir;
    if (last.tab !== tab) dir = TAB_AT[tab] > TAB_AT[last.tab] ? 1 : -1;
    else if (last.i !== i) dir = i > last.i ? 1 : -1;
    else dir = editing ? 1 : -1;
    gsap.fromTo(el.children, { autoAlpha: 0, x: 14 * dir }, { autoAlpha: 1, x: 0, duration: 0.42, ease: EASE.out, stagger: 0.035, overwrite: 'auto', clearProps: CLEAR });
  }, { dependencies: [tab, i, editing, hasCue], scope: root });

  // a new cue pill pops in; switching cue or type gives the header a small beat
  useGSAP(() => {
    const last = headAt.current;
    headAt.current = { i, kind: cue?.kind, count: cues.length };
    const el = root.current;
    if (!el || !last || !hasCue || reduced()) return;
    if (cues.length > last.count) {
      const pills = el.querySelectorAll('.bd-cuenav button:not(.add)');
      gsap.fromTo([...pills].slice(last.count), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: EASE.spring, stagger: 0.05, clearProps: CLEAR });
    }
    if (last.i !== i) {
      const dir = i > last.i ? 1 : -1;
      gsap.fromTo(el.querySelector('.bd-cuehead-main'), { autoAlpha: 0, x: 12 * dir }, { autoAlpha: 1, x: 0, duration: DUR.md, ease: EASE.out, overwrite: 'auto', clearProps: CLEAR });
      tick(el.querySelector('.bd-cuehead .bd-cue-node'), 0.7);
      if (cues.length <= last.count) tick(el.querySelector('.bd-cuenav button.on'), 0.88);
    } else if (last.kind !== cue.kind) {
      tick(el.querySelector('.bd-cuehead .bd-cue-node'), 0.7);
      tick(el.querySelector('.bd-kindgrid button.on'), 0.9);
    }
  }, { dependencies: [i, cue?.kind, cues.length, hasCue], scope: root });

  // the delete confirmation springs open
  useGSAP(() => {
    if (!confirmDel || reduced()) return;
    tick(root.current?.querySelector('.bd-cuehead-tools .confirm'), 0.8);
  }, { dependencies: [confirmDel], scope: root });

  if (!cue) {
    return (
      <div ref={root} className="bd-cues-empty">
        <div className="bd-cues-ghost">
          {['title', 'stat', 'flow', 'bars'].map((k, n) => <span key={k} style={{ '--i': n }}><KindIcon kind={k} /><s /></span>)}
        </div>
        <strong>No cues yet</strong>
        <span className="bd-muted small"><Wand2 size={13} /> Build with AI in step 3, or add one by hand</span>
        <button type="button" className="bd-pill small" onClick={onAdd}><Plus size={15} /> Add a cue</button>
      </div>
    );
  }

  const set = (patch) => onChange(i, { ...cue, ...patch });
  const remove = () => {
    if (!confirmDel) { setConfirmDel(true); return; }
    setConfirmDel(false);
    onDelete(i);
  };

  return (
    <div ref={root} className="bd-cuestep">
      <nav className="bd-cuenav" aria-label="Cues">
        {cues.map((c, j) => (
          <button type="button" key={c.id || j} className={j === i ? 'on' : ''} onClick={() => setSelected(j)}
            aria-current={j === i ? 'true' : undefined} title={c.title || KIND_LABELS[c.kind]}>
            <KindIcon kind={c.kind} size={13} />{j + 1}
          </button>
        ))}
        <button type="button" className="add" onClick={onAdd} aria-label="Add a cue" title="Add a cue"><Plus size={15} /></button>
      </nav>

      <header className="bd-cuehead">
        <span className={`bd-cue-node k-${cue.kind}`}><KindIcon kind={cue.kind} size={16} /></span>
        <span className="bd-cuehead-main">
          <span className="bd-cue-meta"><span className="bd-cue-n">{String(i + 1).padStart(2, '0')}</span>{KIND_LABELS[cue.kind]}{cue.eyebrow ? ` · ${cue.eyebrow}` : ''}</span>
          <span className="bd-cue-title">{cue.title || 'Untitled cue'}</span>
        </span>
        <span className="bd-cuehead-tools">
          <button type="button" className="bd-icon" onClick={onUndo} disabled={!canUndo} aria-label="Undo" title="Undo (Cmd+Z)"><Undo2 size={15} /></button>
          <button type="button" className="bd-icon" onClick={onRedo} disabled={!canRedo} aria-label="Redo" title="Redo (Cmd+Shift+Z)"><Redo2 size={15} /></button>
          <button type="button" className="bd-icon" onClick={() => onMove(i, -1)} disabled={i === 0} aria-label="Move earlier" title="Move earlier"><ArrowLeft size={15} /></button>
          <button type="button" className="bd-icon" onClick={() => onMove(i, 1)} disabled={i === cues.length - 1} aria-label="Move later" title="Move later"><ArrowRight size={15} /></button>
          <button type="button" className={`bd-icon danger ${confirmDel ? 'confirm' : ''}`} onClick={remove} aria-label={confirmDel ? 'Confirm delete' : 'Delete cue'} title="Delete cue">
            {confirmDel ? 'Delete?' : <Trash2 size={15} />}
          </button>
        </span>
      </header>

      <div ref={tabsRef} className="bd-cuetabs bd-glide-tabs" role="tablist" aria-label="Edit this cue">
        <span ref={glideRef} className="bd-tab-glide" aria-hidden="true" />
        {TABS.map(({ id, label, Icon }) => (
          <button type="button" key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} aria-label={label} title={label}>
            <Icon size={14} /> <span className="bd-lbl">{label}</span>
          </button>
        ))}
      </div>

      <div ref={panelRef} className="bd-cuepanel" role="tabpanel" key={`${tab}-${i}`}>
        {tab === 'words' && (
          <>
            <AutoTextarea className="bd-input" rows={1} placeholder="Eyebrow, like How it works" value={cue.eyebrow || ''} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} onChange={(e) => set({ eyebrow: e.target.value.replace(/\n/g, ' ') })} />
            <AutoTextarea className="bd-input" rows={1} placeholder="Headline" value={cue.title || ''} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} onChange={(e) => set({ title: e.target.value.replace(/\n/g, ' ') })} />
            <AutoTextarea className="bd-input" rows={2} placeholder="Supporting line (optional)" value={cue.body || ''} onChange={(e) => set({ body: e.target.value })} />
          </>
        )}

        {tab === 'visual' && !editing && (
          <>
            <div className="bd-kindgrid" role="radiogroup" aria-label="Slide type">
              {Object.entries(KIND_LABELS).map(([k, label]) => (
                <button type="button" key={k} role="radio" aria-checked={cue.kind === k} className={cue.kind === k ? 'on' : ''}
                  onClick={() => { if (k !== cue.kind) set({ kind: k, variant: undefined, extra: undefined, ...seedFor(k, cue) }); }}>
                  <KindIcon kind={k} size={14} /><span>{label}</span>
                </button>
              ))}
            </div>
            <StylePicker cue={cue} index={i} thumbFor={thumbFor}
              onPick={(v) => {
                set({ variant: v === 'default' ? undefined : v, extra: v === 'default' ? cue.extra : extraFor(v, cue) || undefined });
                if (v === 'pricing' || v === 'booking') setEditing(true);
              }} />
            {editLabel(cue)
              ? <button type="button" className="bd-pill small bd-edit-style" onClick={() => setEditing(true)}><Pencil size={14} /> {editLabel(cue)}</button>
              : <p className="bd-muted small">{KIND_HINTS[cue.kind]} It uses the headline and supporting line from Words.</p>}
          </>
        )}

        {tab === 'visual' && editing && (
          <>
            <button type="button" className="bd-back" onClick={() => setEditing(false)}><ArrowLeft size={14} /> Type and style</button>
            {cue.kind === 'stat' && (
              <>
                <div className="bd-row">
                  <input className="bd-input small" placeholder="$ or €" aria-label="Text before the number" value={cue.stat?.prefix || ''} onChange={(e) => set({ stat: { ...cue.stat, prefix: e.target.value } })} />
                  <input className="bd-input" type="number" placeholder="Number, like 40" aria-label="The number" value={cue.stat?.value ?? ''} onChange={(e) => set({ stat: { ...cue.stat, value: parseFloat(e.target.value) || 0 } })} />
                  <input className="bd-input small" placeholder="% or x" aria-label="Text after the number" value={cue.stat?.suffix || ''} onChange={(e) => set({ stat: { ...cue.stat, suffix: e.target.value } })} />
                </div>
                <AutoTextarea className="bd-input" rows={1} placeholder="What it measures, like more booked calls" value={cue.stat?.label || ''} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} onChange={(e) => set({ stat: { ...cue.stat, label: e.target.value.replace(/\n/g, ' ') } })} />
                {variantOf(cue) === 'compare' && <CompareField cue={cue} set={set} />}
                {variantOf(cue) === 'ring' && <p className="bd-muted small">Use % after the number to fill the ring that far.</p>}
              </>
            )}
            {cue.kind === 'flow' && (
              <>
                <ListField multiline rows={3} placeholder={'One step per line, like\nConnect your account\nWe build your ads'} aria-label="Steps, one per line" value={cue.steps} format={toLines} parse={fromLines} onChange={(steps) => set({ steps })} />
                {variantOf(cue) === 'timeline' && <TimelineField cue={cue} set={set} />}
              </>
            )}
            {cue.kind === 'orbit' && <ListField multiline rows={3} placeholder={'One name per line, like\nInstagram\nFacebook'} aria-label="What it connects to, one per line" value={cue.chips} format={toLines} parse={fromLines} onChange={(chips) => set({ chips })} />}
            {cue.kind === 'bars' && <BarsEditor items={cue.items || []} onChange={(items) => set({ items })} />}
            {cue.kind === 'cta' && variantOf(cue) === 'pricing' && <PricingFields cue={cue} set={set} context={context} />}
            {cue.kind === 'cta' && variantOf(cue) === 'booking' && <BookingFields cue={cue} set={set} />}
            {cue.kind === 'cta' && variantOf(cue) === 'default' && <ButtonText cue={cue} set={set} />}
          </>
        )}

        {tab === 'design' && (
          <SlideStyle cue={cue} index={i} mode={mode} brand={brand} piece={piece} last={lastPiece} onPiece={onPiece} onCue={set} picks={picks}
            onEditChart={() => { setTab('visual'); setEditing(true); }}
            onChange={(look) => { const next = { ...cue }; if (look) next.look = look; else delete next.look; onChange(i, next); }} />
        )}

        {tab === 'layers' && (
          <LayersPanel cue={cue} piece={piece} picks={picks} onPiece={onPiece}
            onChange={(look) => { const next = { ...cue }; if (look) next.look = look; else delete next.look; onChange(i, next); }} />
        )}

        {tab === 'notes' && (
          <AutoTextarea className="bd-input notes bd-notes-field" rows={4} placeholder="What to say and what to ask (only you see these)" value={cue.notes || ''} onChange={(e) => set({ notes: e.target.value })} />
        )}

        {tab === 'voice' && (
          <>
            <ListField placeholder="Phrases, separated by commas" aria-label="Voice phrases, separated by commas" value={cue.keywords} format={csv} parse={(t) => fromCsv(t).map((k) => k.toLowerCase())} onChange={(keywords) => set({ keywords })} />
            <p className="bd-muted small">With voice cues on, saying one of these during the call moves the slides to this cue.</p>
          </>
        )}
      </div>
    </div>
  );
}
