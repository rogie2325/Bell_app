// The Design tab of a cue: everything on the slide is a piece that can be
// selected (click it on the preview), moved and resized (drag it, or its
// corner, on the preview), recoloured, given a photo or corners, hidden, and
// for text, rewritten. Pieces can also be added: text, a shape, an image or an
// icon, each with a ready-made entrance. Sized to fit the cue card without
// scrolling.
import React, { useRef, useState } from 'react';
import {
  Bold, Check, Eye, EyeOff, Group, ImagePlus, Ungroup, Loader2, Move, MousePointerClick, Palette, Plus, RotateCcw, Shapes, Smile, Square, Trash2, Type, ZoomIn,
} from 'lucide-react';
import { LAYER_ANIMS, LAYER_SHAPES, LOOK_COLORS, PHOTO_FRAME_DEFAULT, SHAPES, cleanFrame, cleanLook, hasPhotoSlot } from '../presentation/look';
import { visualKind } from '../slides/registry';
import { uploadSlidePhoto } from './api';
import AutoTextarea from './AutoTextarea';
import TextTools from './TextTools';
import SlideIcon from '../slides/Icon';
import { DRAG_TYPE, addLayer } from './layerFactory';
import { deletePieces, groupOf, groupPieces, patchPieces, ungroupPieces } from './pieceEdits';
import { EASE, gsap, reduced, useGSAP } from './motion';

const CLEAR = 'opacity,visibility,transform';
// a small springy beat on the option that was just chosen
const tick = (el, from = 0.78) => el && gsap.fromTo(el, { scale: from }, { scale: 1, duration: 0.5, ease: 'back.out(3)', overwrite: 'auto', clearProps: 'transform' });
const popIn = (els, stagger = 0.02) => els?.length && gsap.fromTo(els, { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: EASE.spring, stagger, clearProps: CLEAR });

// Which cue field a template text piece shows.
const TEXT_FIELD = { headline: 'title', body: 'body', eyebrow: 'eyebrow' };
const ICONS = ['Sparkles', 'Star', 'Heart', 'CircleCheck', 'Zap', 'Rocket', 'Trophy', 'Target', 'TrendingUp', 'Clock', 'Calendar', 'Phone', 'Mail', 'MapPin', 'Home', 'ShieldCheck', 'ThumbsUp', 'Gift', 'Lightbulb', 'DollarSign'];

function Swatches({ brand, value, onPick, resetLabel }) {
  const swatches = [...new Set([...brand.filter(Boolean).map((c) => c.toLowerCase()), ...LOOK_COLORS])].slice(0, 11);
  const ref = useRef(null);
  const shown = useRef(false);
  // the row pops in once, then the picked swatch gives a little tick
  useGSAP(() => {
    if (reduced() || !ref.current) return;
    if (!shown.current) { shown.current = true; popIn(ref.current.children, 0.018); return () => { shown.current = false; }; }
    tick(ref.current.querySelector('.bd-cz-sw.on'));
  }, { dependencies: [value], scope: ref });
  return (
    <div ref={ref} className="bd-cz-swatches">
      <button type="button" className={`bd-cz-sw reset ${!value ? 'on' : ''}`} onClick={() => onPick(null)} title={resetLabel} aria-label={resetLabel}><RotateCcw size={13} /></button>
      {swatches.map((c) => (
        <button type="button" key={c} className={`bd-cz-sw ${value === c ? 'on' : ''}`} style={{ background: c }} onClick={() => onPick(c)} aria-label={`Color ${c}`} title={c}>
          {value === c && <Check size={13} color={c === '#ffffff' ? '#111' : '#fff'} />}
        </button>
      ))}
      <label className="bd-cz-sw custom" title="Pick any color" aria-label="Pick any color">
        <input type="color" value={value || '#7c3aed'} onChange={(e) => onPick(e.target.value)} />
      </label>
    </div>
  );
}

// `piece` is the piece being styled (null for the whole slide); `last` is the
// piece clicked most recently, so the switch can go back to it.
export default function SlideStyle({ cue, index, mode, brand = [], piece, last, onPiece, onChange, onCue, picks = [], onEditChart }) {
  const look = cue.look || {};
  const fileRef = useRef(null);
  const rootRef = useRef(null);
  const viewAt = useRef(null);
  const [state, setState] = useState({ busy: false, error: '' });
  const [slideTab, setSlideTab] = useState('photo');
  const [textTab, setTextTab] = useState('type');
  const photoOk = hasPhotoSlot(mode, visualKind(cue), index);
  const part = piece?.part || null;
  const caps = part ? String(piece.caps || 'color shape photo').split(/\s+/) : ['photo', 'color', 'shape'];
  const layer = part && caps.includes('layer') ? (look.layers || []).find((l) => l.id === part) : null;
  const isText = Boolean(part) && caps.includes('text');
  const cur = part && !layer ? look.parts?.[part] || {} : look;
  const canPhoto = part ? caps.includes('photo') : photoOk;

  // the add chips pop in on open; switching piece (or to several pieces)
  // settles the new view in from just above
  const view = picks.length > 1 ? 'multi' : part || 'slide';
  useGSAP(() => {
    const last = viewAt.current;
    viewAt.current = view;
    const el = rootRef.current;
    if (!el || reduced()) return;
    if (last === null) { popIn(el.querySelectorAll('.bd-cz-add > .bd-chip'), 0.04); return () => { viewAt.current = null; }; }
    if (last === view) return;
    gsap.fromTo(el.children, { autoAlpha: 0, y: -6 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: EASE.out, stagger: 0.04, overwrite: 'auto', clearProps: CLEAR });
  }, { dependencies: [view], scope: rootRef });

  // a piece picked by position keeps how to find it again
  const identity = piece?.sel ? { sel: piece.sel, fill: piece.fill || undefined, inl: piece.inl || undefined, name: piece.label } : {};
  const set = (patch) => onChange(cleanLook(part && !layer
    ? { ...look, parts: { ...(look.parts || {}), [part]: { ...identity, ...cur, ...patch } } }
    : { ...look, ...patch }));
  // the slide's photo wins over photos put on single tiles before
  const setSlidePhoto = (photo) => onChange(cleanLook({
    ...look, photo, frame: null,
    parts: Object.fromEntries(Object.entries(look.parts || {}).map(([id, p]) => {
      const { photo: _p, frame: _f, ...rest } = p;
      return [id, rest];
    })),
  }));
  const setLayer = (patch) => onChange(cleanLook({ ...look, layers: (look.layers || []).map((l) => (l.id === part ? { ...l, ...patch } : l)) }));
  const removeLayer = () => { onChange(cleanLook({ ...look, layers: (look.layers || []).filter((l) => l.id !== part) })); onPiece(null); };
  const reset = () => {
    if (!part) { onChange(null); return; }
    const parts = { ...(look.parts || {}) };
    delete parts[part];
    onChange(cleanLook({ ...look, parts }));
  };
  const upload = async (file, apply) => {
    if (!file) return;
    setState({ busy: true, error: '' });
    try {
      apply(await uploadSlidePhoto(file));
      setState({ busy: false, error: '' });
    } catch (e) {
      setState({ busy: false, error: e.message || 'Upload failed' });
    }
  };
  // add a piece in the middle of the slide and select it
  const add = (type, extra = {}) => {
    const made = addLayer(look, type, extra);
    onChange(made.look);
    if (made.piece) onPiece(made.piece);
  };
  const addImage = useRef(null);
  // chips drag onto the slide preview, which drops the piece where it lands
  const dragStart = (type) => (e) => { e.dataTransfer.setData(DRAG_TYPE, type); e.dataTransfer.effectAllowed = 'copy'; };

  const styled = part ? Boolean(layer || look.parts?.[part]) : Boolean(cleanLook(look));
  const placeRow = part && !layer && (
    <section className="bd-cz-sec row">
      <span className="bd-cz-label"><Move size={14} /> Size</span>
      <div className="bd-cz-place">
        <input className="bd-bar-slider" type="range" min="0.4" max="2.5" step="0.05" value={cur.s || 1} aria-label="Size"
          style={{ '--fill': `${(((cur.s || 1) - 0.4) / 2.1) * 100}%` }} onChange={(e) => set({ s: Number(e.target.value) })} />
        <button type="button" className={`bd-chip ${cur.hidden ? 'on' : ''}`} onClick={() => set({ hidden: !cur.hidden })} aria-pressed={Boolean(cur.hidden)}>
          {cur.hidden ? <EyeOff size={13} /> : <Eye size={13} />} {cur.hidden ? 'Hidden' : 'Shown'}
        </button>
        {(cur.x || cur.y || (cur.s && cur.s !== 1)) && <button type="button" className="bd-chip" onClick={() => set({ x: 0, y: 0, s: 1 })}>Put back</button>}
      </div>
    </section>
  );

  // several pieces (Shift-click or a group) are styled together
  if (picks.length > 1) {
    const grouped = picks.every((p) => groupOf(look, p.part)?.id === groupOf(look, picks[0].part)?.id && groupOf(look, p.part));
    return (
      <div ref={rootRef} className="bd-style">
        <div className="bd-style-top">
          <span className="bd-multi-title"><MousePointerClick size={14} /> {picks.length} pieces selected</span>
          <button type="button" className="bd-cz-reset" onClick={() => onPiece(null)}>Deselect</button>
        </div>
        <div className="bd-cz-add">
          {grouped
            ? <button type="button" className="bd-chip" onClick={() => onChange(ungroupPieces(look, picks))}><Ungroup size={13} /> Ungroup</button>
            : <button type="button" className="bd-chip" onClick={() => onChange(groupPieces(look, picks))}><Group size={13} /> Group</button>}
          <button type="button" className="bd-chip" onClick={() => onChange(patchPieces(look, picks, (p) => ({ hidden: !p.hidden })))}><EyeOff size={13} /> Hide</button>
          <button type="button" className="bd-chip" onClick={() => onChange(patchPieces(look, picks, () => ({ x: 0, y: 0, s: 1 })))}>Put back</button>
          <button type="button" className="bd-chip" onClick={() => { onChange(deletePieces(look, picks)); onPiece(null); }}><Trash2 size={13} /> Delete</button>
        </div>
        <section className="bd-cz-sec row">
          <span className="bd-cz-label"><Palette size={14} /> Color</span>
          <Swatches brand={brand} value={null} onPick={(color) => onChange(patchPieces(look, picks, () => ({ color })))} resetLabel="Template colors" />
        </section>
        <p className="bd-muted small">Drag the box on the slide to move them together, pull a corner to resize them together. Shift-click adds or removes a piece.</p>
      </div>
    );
  }
  // the bar chart: its numbers and labels are edited, the bars follow them
  // infographic components are edited through their numbers and words, and moved or resized whole
  const WHOLE = { chart: ['Bar chart', 'The bars follow their numbers. Change the numbers and names here.', 'Edit numbers and labels'], plans: ['Pricing cards', 'Drag them on the slide or pull a corner to resize. Change plans, prices and what is included here.', 'Edit plans and prices'], steps: ['Steps', 'The steps are one component. Change, add or reorder the steps here.', 'Edit the steps'], links: ['Connections', 'The connections are one component. Change what it connects to here.', 'Edit what it connects to'] };
  if (WHOLE[part]) {
    const [title, help, action] = WHOLE[part];
    return (
      <div ref={rootRef} className="bd-style">
        <div className="bd-style-top"><span className="bd-multi-title"><MousePointerClick size={14} /> {title}</span></div>
        <p className="bd-muted small">{help}</p>
        <button type="button" className="bd-pill small" onClick={onEditChart}><Type size={14} /> {action}</button>
        {part === 'plans' && placeRow}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="bd-style">
      <div className="bd-style-top">
        <div className="bd-cz-scope" role="radiogroup" aria-label="What to style">
          <button type="button" role="radio" aria-checked={Boolean(part)} className={part ? 'on' : ''} disabled={!last} onClick={() => last && onPiece(last)}
            title={last ? undefined : 'Click anything on the slide'}>
            <MousePointerClick size={13} /> {last?.label || 'Click anything on the slide'}
          </button>
          <button type="button" role="radio" aria-checked={!part} className={!part ? 'on' : ''} onClick={() => onPiece(null)}>Whole slide</button>
        </div>
        {styled && !layer && <button type="button" className="bd-cz-reset" onClick={reset}>Reset</button>}
        {layer && <button type="button" className="bd-icon" onClick={removeLayer} aria-label="Delete this piece" title="Delete this piece"><Trash2 size={15} /></button>}
        {part && !layer && <button type="button" className="bd-icon" onClick={() => set({ hidden: !cur.hidden })} aria-label={cur.hidden ? 'Bring this piece back' : 'Delete this piece'} title={cur.hidden ? 'Bring it back' : 'Delete this piece'}>{cur.hidden ? <Eye size={15} /> : <Trash2 size={15} />}</button>}
      </div>

      {layer && <LayerPanel layer={layer} brand={brand} onLayer={setLayer} busy={state.busy} onUpload={(f) => upload(f, (photo) => setLayer({ photo }))} />}

      {!layer && isText && (
        <>
          {TEXT_FIELD[part] && (
            <AutoTextarea className="bd-input" rows={1} value={cue[TEXT_FIELD[part]] || ''} aria-label={`${piece.label} words`}
              onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} onChange={(e) => onCue({ [TEXT_FIELD[part]]: e.target.value.replace(/\n/g, ' ') })} />
          )}
          <div className="bd-cz-subtabs" role="tablist" aria-label="Text">
            {[['type', 'Type'], ['color', 'Color'], ['size', 'Size']].map(([id, label]) => (
              <button type="button" role="tab" key={id} aria-selected={textTab === id} className={textTab === id ? 'on' : ''} onClick={() => setTextTab(id)}>{label}</button>
            ))}
          </div>
          {textTab === 'type' && <TextTools value={cur} onChange={set} />}
          {textTab === 'color' && (
            <section className="bd-cz-sec row">
              <span className="bd-cz-label"><Palette size={14} /> Color</span>
              <Swatches brand={brand} value={cur.color} onPick={(color) => set({ color })} resetLabel="Template color" />
            </section>
          )}
          {textTab === 'size' && placeRow}
        </>
      )}

      {!layer && !isText && (
        <>
          {!part && (
            <div className="bd-cz-subtabs" role="tablist" aria-label="Whole slide">
              {[['photo', 'Photo'], ['colors', 'Colors'], ['corners', 'Corners']].map(([id, label]) => (
                <button type="button" role="tab" key={id} aria-selected={slideTab === id} className={slideTab === id ? 'on' : ''} onClick={() => setSlideTab(id)}>{label}</button>
              ))}
            </div>
          )}
          {(part ? caps.includes('photo') : slideTab === 'photo') && (
            <section className="bd-cz-sec row">
              <span className="bd-cz-label"><ImagePlus size={14} /> Photo</span>
              {canPhoto ? (
                <div className="bd-cz-photo">
                  {cur.photo && <Framer src={cur.photo} frame={cur.frame} onFrame={(f) => set({ frame: f })} />}
                  <div className="bd-cz-photo-tools">
                    <div className="bd-cz-photo-actions">
                      <button type="button" className="bd-pill small" onClick={() => fileRef.current?.click()} disabled={state.busy}>
                        {state.busy ? <Loader2 className="bd-spin" size={14} /> : <ImagePlus size={14} />} {cur.photo ? 'Replace' : 'Add photo'}
                      </button>
                      {cur.photo && <button type="button" className="bd-icon" onClick={() => set({ photo: null, frame: null })} aria-label="Remove photo" title="Remove photo"><Trash2 size={15} /></button>}
                    </div>
                    {cur.photo && <FrameControls frame={cur.frame} onFrame={(f) => set({ frame: f })} />}
                  </div>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0], (photo) => (part ? set({ photo }) : setSlidePhoto(photo))); e.target.value = ''; }} />
                </div>
              ) : (
                <span className="bd-muted small">Click a tile or card on the slide to put a photo in it, or add an image below.</span>
              )}
            </section>
          )}
          {!part && slideTab === 'colors' && (
            <section className="bd-cz-sec row">
              <span className="bd-cz-label"><Square size={14} /> Background</span>
              <Swatches brand={brand} value={look.bg} onPick={(bg) => onChange(cleanLook({ ...look, bg }))} resetLabel="Template background" />
            </section>
          )}
          {(part ? caps.includes('color') : slideTab === 'colors') && (
            <section className="bd-cz-sec row">
              <span className="bd-cz-label"><Palette size={14} /> {part ? 'Color' : 'Tiles'}</span>
              <Swatches brand={brand} value={cur.color} onPick={(color) => set({ color })} resetLabel={part ? 'Same as the slide' : 'Template colors'} />
            </section>
          )}
          {(part ? caps.includes('shape') : slideTab === 'corners') && (
            <section className="bd-cz-sec row">
              <span className="bd-cz-label"><Shapes size={14} /> Corners</span>
              <div className="bd-cz-shapes" role="radiogroup" aria-label="Corners">
                <button type="button" role="radio" aria-checked={!cur.shape} className={!cur.shape ? 'on' : ''} onClick={() => set({ shape: null })}>{part ? 'Slide' : 'Template'}</button>
                {SHAPES.map((sh) => (
                  <button type="button" key={sh.id} role="radio" aria-checked={cur.shape === sh.id} className={cur.shape === sh.id ? 'on' : ''} onClick={() => set({ shape: sh.id })}>
                    <i style={{ borderRadius: Math.min(sh.r, 9) }} />{sh.label}
                  </button>
                ))}
              </div>
            </section>
          )}
          {placeRow}
        </>
      )}

      <div className="bd-cz-add" role="group" aria-label="Add to the slide">
        <span className="bd-cz-label"><Plus size={14} /> Add</span>
        <button type="button" className="bd-chip" draggable onDragStart={dragStart('text')} onClick={() => add('text')} title="Click to add, or drag onto the slide"><Type size={13} /> Text</button>
        <button type="button" className="bd-chip" draggable onDragStart={dragStart('shape')} onClick={() => add('shape')} title="Click to add, or drag onto the slide"><Square size={13} /> Shape</button>
        <button type="button" className="bd-chip" onClick={() => addImage.current?.click()} disabled={state.busy} title="Pick a photo, or drop one onto the slide">{state.busy ? <Loader2 className="bd-spin" size={13} /> : <ImagePlus size={13} />} Image</button>
        <button type="button" className="bd-chip" draggable onDragStart={dragStart('icon')} onClick={() => add('icon')} title="Click to add, or drag onto the slide"><Smile size={13} /> Icon</button>
        <input ref={addImage} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0], (photo) => add('image', { photo })); e.target.value = ''; }} />
      </div>
      {state.error && <p className="bd-error">{state.error}</p>}
    </div>
  );
}

// Settings for a piece the presenter added.
function LayerPanel({ layer, brand, onLayer, busy, onUpload }) {
  const fileRef = useRef(null);
  const iconsRef = useRef(null);
  const iconsAt = useRef(null);
  // the icon grid pops in for a new icon piece; a picked icon ticks
  useGSAP(() => {
    const last = iconsAt.current;
    iconsAt.current = layer.id;
    const el = iconsRef.current;
    if (!el || reduced()) return;
    if (last !== layer.id) { popIn(el.children, 0.012); return () => { iconsAt.current = last; }; }
    tick(el.querySelector('button.on'), 0.8);
  }, { dependencies: [layer.id, layer.icon], scope: iconsRef });
  return (
    <>
      {layer.type === 'text' && (
        <>
          <AutoTextarea className="bd-input" rows={1} value={layer.text} placeholder="Type your text" aria-label="Your text" onChange={(e) => onLayer({ text: e.target.value })} />
          <TextTools value={{ ...layer, weight: layer.weight || (layer.bold ? 700 : undefined) }} defaultAlign="left"
            base={[{ id: 'head', label: 'Headline font' }, { id: 'body', label: 'Text font' }]}
            onChange={(patch) => onLayer({ ...patch, ...('weight' in patch ? { bold: false } : {}), font: 'font' in patch ? patch.font || 'head' : layer.font, align: 'align' in patch ? patch.align || 'left' : layer.align })} />
          <div className="bd-cz-sec row">
            <span className="bd-cz-label"><Type size={14} /> Size</span>
            <div className="bd-cz-place">
              <input className="bd-bar-slider" type="range" min="16" max="200" step="2" value={layer.size} aria-label="Text size" style={{ '--fill': `${((layer.size - 16) / 184) * 100}%` }} onChange={(e) => onLayer({ size: Number(e.target.value) })} />
            </div>
          </div>
        </>
      )}
      {layer.type === 'image' && (
        <div className="bd-cz-sec row">
          <span className="bd-cz-label"><ImagePlus size={14} /> Image</span>
          <div className="bd-cz-photo">
            <Framer src={layer.photo} frame={layer.frame} onFrame={(f) => onLayer({ frame: f })} />
            <div className="bd-cz-photo-tools">
              <button type="button" className="bd-pill small" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? <Loader2 className="bd-spin" size={14} /> : <ImagePlus size={14} />} Replace</button>
              <FrameControls frame={layer.frame} onFrame={(f) => onLayer({ frame: f })} />
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </div>
      )}
      {layer.type === 'icon' && (
        <div className="bd-cz-sec row">
          <span className="bd-cz-label"><Shapes size={14} /> Behind</span>
          <div className="bd-cz-shapes" role="radiogroup" aria-label="Behind the icon">
            <button type="button" role="radio" aria-checked={!layer.bare} className={!layer.bare ? 'on' : ''} onClick={() => onLayer({ bare: false })}><i style={{ borderRadius: 9 }} />Circle</button>
            <button type="button" role="radio" aria-checked={Boolean(layer.bare)} className={layer.bare ? 'on' : ''} onClick={() => onLayer({ bare: true })}><i style={{ borderRadius: 9, background: 'transparent', boxShadow: 'inset 0 0 0 1.5px currentColor' }} />Transparent</button>
          </div>
        </div>
      )}
      {layer.type === 'icon' && (
        <div ref={iconsRef} className="bd-cz-icons" role="radiogroup" aria-label="Icon">
          {ICONS.map((ic) => (
            <button type="button" key={ic} role="radio" aria-checked={layer.icon === ic} className={layer.icon === ic ? 'on' : ''} onClick={() => onLayer({ icon: ic })} title={ic}>
              <SlideIcon id={ic} size={18} color="currentColor" />
            </button>
          ))}
        </div>
      )}
      {layer.type !== 'image' && (
        <div className="bd-cz-sec row">
          <span className="bd-cz-label"><Palette size={14} /> Color</span>
          <Swatches brand={brand} value={layer.color} onPick={(color) => onLayer({ color })} resetLabel="Template color" />
        </div>
      )}
      {(layer.type === 'shape' || layer.type === 'image') && (
        <div className="bd-cz-sec row">
          <span className="bd-cz-label"><Shapes size={14} /> Shape</span>
          <div className="bd-cz-shapes" role="radiogroup" aria-label="Shape">
            {LAYER_SHAPES.map((sh) => (
              <button type="button" key={sh} role="radio" aria-checked={layer.shape === sh} className={layer.shape === sh ? 'on' : ''} onClick={() => onLayer({ shape: sh })}>
                <i style={{ borderRadius: sh === 'rect' ? 3 : 9 }} />{{ rect: 'Box', pill: 'Pill', circle: 'Circle' }[sh]}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="bd-cz-sec row">
        <span className="bd-cz-label"><Move size={14} /> Enter</span>
        <div className="bd-cz-place">
          <select className="bd-select" value={layer.anim} onChange={(e) => onLayer({ anim: e.target.value })} aria-label="Entrance">
            {LAYER_ANIMS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
          <input className="bd-bar-slider" type="range" min="0" max="60" step="2" value={layer.delay ?? 10} aria-label="Entrance delay" title="When it comes in"
            style={{ '--fill': `${((layer.delay ?? 10) / 60) * 100}%` }} onChange={(e) => onLayer({ delay: Number(e.target.value) })} />
        </div>
      </div>
    </>
  );
}

// Drag inside the thumbnail to choose the part of the photo that stays in view.
function Framer({ src, frame, onFrame }) {
  const f = { ...PHOTO_FRAME_DEFAULT, ...(frame || {}) };
  const box = useRef(null);
  const at = (e) => {
    const r = box.current.getBoundingClientRect();
    return { x: Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))), y: Math.round(Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100))) };
  };
  const onDown = (e) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    onFrame(cleanFrame({ ...f, ...at(e) }));
    const move = (ev) => onFrame(cleanFrame({ ...f, ...at(ev) }));
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  const onKey = (e) => {
    const step = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (!step) return;
    e.preventDefault();
    onFrame(cleanFrame({ ...f, x: f.x + step[0], y: f.y + step[1] }));
  };
  return (
    <div ref={box} className="bd-cz-framer" role="slider" tabIndex={0} aria-label="Photo focus point, drag or use the arrow keys" aria-valuetext={`${f.x}% across, ${f.y}% down`}
      onPointerDown={onDown} onKeyDown={onKey} title="Drag to choose what stays in view">
      <img src={src} alt="" style={{ objectFit: f.fit === 'fit' ? 'contain' : 'cover', objectPosition: `${f.x}% ${f.y}%`, transformOrigin: `${f.x}% ${f.y}%`, transform: `scale(${f.zoom})`, filter: f.mono ? 'grayscale(1)' : 'none' }} />
      <i style={{ left: `${f.x}%`, top: `${f.y}%` }} />
      <Move size={12} className="bd-cz-framer-hint" />
    </div>
  );
}

// Zoom, fill or fit, and black and white.
function FrameControls({ frame, onFrame }) {
  const f = { ...PHOTO_FRAME_DEFAULT, ...(frame || {}) };
  const up = (patch) => onFrame(cleanFrame({ ...f, ...patch }));
  return (
    <div className="bd-cz-frame">
      <label className="bd-cz-zoom" title="Zoom">
        <ZoomIn size={14} />
        <input type="range" min="1" max="3" step="0.05" value={f.zoom} onChange={(e) => up({ zoom: Number(e.target.value) })} aria-label="Zoom" />
      </label>
      <div className="bd-cz-chips">
        <button type="button" className={f.fit === 'fill' ? 'on' : ''} onClick={() => up({ fit: 'fill' })} aria-pressed={f.fit === 'fill'}>Fill</button>
        <button type="button" className={f.fit === 'fit' ? 'on' : ''} onClick={() => up({ fit: 'fit', zoom: 1 })} aria-pressed={f.fit === 'fit'}>Fit</button>
        <button type="button" className={f.mono ? 'on' : ''} onClick={() => up({ mono: !f.mono })} aria-pressed={f.mono}>B&amp;W</button>
        {frame && <button type="button" onClick={() => onFrame(null)} title="Center, no zoom">Reset</button>}
      </div>
    </div>
  );
}
