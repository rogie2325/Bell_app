// The style library picker (live thumbnails of each look for the cue's type)
// and the fields that go with the chosen look, like the pricing card's plan,
// price and features. Pickers and sliders first; typing only for real words.
import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Plus, Star, Trash2, Wand2 } from 'lucide-react';
import { postJson } from './api';
import { SlidePlayer, SlideThumb } from '../slides/SlidePlayer';
import { CURRENCIES, MEETING_LENGTHS, PERIODS, TIME_UNITS, VARIANTS, cleanExtra, variantOf } from '../presentation/variants';
import { extraFor } from './styleSeeds';
import { EASE, gsap, reduced, useGSAP } from './motion';

const CLEAR = 'opacity,visibility,transform';
const tick = (el, from = 0.82) => el && gsap.fromTo(el, { scale: from }, { scale: 1, duration: 0.5, ease: 'back.out(2.6)', overwrite: 'auto', clearProps: 'transform' });

// in price order, so an added plan gets the next name up
const PLANS = ['Starter', 'Basic', 'Growth', 'Pro', 'Scale', 'Premium', 'Enterprise'];

export function StylePicker({ cue, index, thumbFor, onPick }) {
  const list = (VARIANTS[cue.kind] || []).filter((v) => !v.own || v.id === cue.variant);
  const current = variantOf(cue);
  // the hovered style plays its animation; the rest show their settled frame
  const [hover, setHover] = useState(null);
  // the thumbnails settle in with a stagger for each slide type; a picked
  // style gives its thumbnail a small springy beat
  const ref = useRef(null);
  const at = useRef(null);
  useGSAP(() => {
    const last = at.current;
    at.current = { kind: cue.kind, current };
    const el = ref.current;
    if (!el || reduced()) return;
    if (!last || last.kind !== cue.kind) {
      gsap.fromTo(el.children, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.55, ease: EASE.out, stagger: 0.05, overwrite: 'auto', clearProps: CLEAR });
      return () => { at.current = last; };
    }
    if (last.current !== current) {
      tick(el.querySelector('button.on .bd-styles-thumb'), 0.92);
    }
  }, { dependencies: [cue.kind, current], scope: ref });
  if (list.length < 2) return null;
  return (
    <div ref={ref} className="bd-styles" role="radiogroup" aria-label="Style">
      {list.map((v) => (
        <button type="button" key={v.id} role="radio" aria-checked={current === v.id} className={current === v.id ? 'on' : ''} onClick={() => onPick(v.id)}
          onMouseEnter={() => setHover(v.id)} onMouseLeave={() => setHover((h) => (h === v.id ? null : h))} onFocus={() => setHover(v.id)} onBlur={() => setHover(null)}>
          <span className="bd-styles-thumb">
            {thumbFor && (hover === v.id
              ? <SlidePlayer playKey={`hover-${v.id}`} inputProps={thumbFor({ ...cue, variant: v.id === 'default' ? undefined : v.id, extra: extraFor(v.id, cue) }, index)} />
              : <SlideThumb inputProps={thumbFor({ ...cue, variant: v.id === 'default' ? undefined : v.id, extra: extraFor(v.id, cue) }, index)} width={168} />)}
          </span>
          <span className="bd-styles-name">{v.label}</span>
        </button>
      ))}
    </div>
  );
}

const niceMax = (v) => {
  const top = Math.max(10, Number(v) || 0) * 1.6;
  const mag = 10 ** Math.floor(Math.log10(top));
  return Math.ceil(top / mag) * mag;
};

function Slider({ value, onChange, label, max }) {
  const top = max || niceMax(value);
  const step = top > 2000 ? 10 : top > 200 ? 1 : 0.5;
  return (
    <div className="bd-slide-num">
      <input className="bd-bar-slider" type="range" min="0" max={top} step={step} value={Number(value) || 0} aria-label={label}
        style={{ '--fill': `${((Number(value) || 0) / top) * 100}%` }} onChange={(e) => onChange(Number(e.target.value))} />
      <input className="bd-input bd-bar-num" type="number" min="0" step={step} value={Number(value) || 0} aria-label={`${label}, exact`} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} />
    </div>
  );
}

// Up to three plans side by side. Pick a plan to edit it; star the one you
// recommend (it is highlighted and carries the button). Currency and billing
// period are shared by every plan.
export function PricingFields({ cue, set, context = {} }) {
  const x = extraFor('pricing', cue);
  const plans = x.plans?.length ? x.plans : [{ plan: x.plan || 'Growth', price: x.price ?? 499, features: x.features || [] }];
  const [at, setAt] = useState(0);
  const i = Math.min(at, plans.length - 1);
  const p = plans[i];
  const put = (patch) => set({ extra: cleanExtra({ ...x, ...patch }) });
  const putPlan = (patch) => put({ plans: plans.map((q, j) => (j === i ? { ...q, ...patch } : q)) });
  const addPlan = () => {
    const used = new Set(plans.map((q) => q.plan));
    const last = plans[plans.length - 1];
    const from = Math.max(0, PLANS.indexOf(last.plan) + 1);
    const name = [...PLANS.slice(from), ...PLANS].find((n) => !used.has(n)) || `Plan ${plans.length + 1}`;
    put({ plans: [...plans, { plan: name, price: Math.round(((Number(last.price) || 100) * 2) / 10) * 10, features: [] }] });
    setAt(plans.length);
  };
  const removePlan = () => { put({ plans: plans.filter((_, j) => j !== i) }); setAt(Math.max(0, i - 1)); };
  const star = () => put({ plans: plans.map((q, j) => ({ ...q, featured: j === i ? !q.featured : false })) });
  // fill what each plan includes and its terms from the presenter's material
  const [fill, setFill] = useState({ busy: false, error: '' });
  const fillFromMaterial = async () => {
    setFill({ busy: true, error: '' });
    try {
      const out = await postJson('/api/demo/plans', {
        plans: plans.map((q) => ({ plan: q.plan, price: q.price })), currency: x.currency ?? '$', period: x.period || 'month',
        product: context.product, brief: context.brief, notes: cue.notes,
      });
      const got = out.plans || [];
      const empty = got.every((g) => !g.features?.length && !g.terms);
      put({ plans: plans.map((q, j) => ({ ...q, ...(got[j]?.features?.length ? { features: got[j].features } : {}), ...(got[j]?.terms ? { terms: got[j].terms } : {}) })) });
      setFill({ busy: false, error: empty ? 'Your material does not say what these plans include. Type it in below.' : '' });
    } catch (e) {
      setFill({ busy: false, error: e.message || 'Could not fill the plans' });
    }
  };

  // a new plan tab pops in, switching plans slides its fields in, and the
  // recommended star springs when it moves
  const ref = useRef(null);
  const was = useRef(null);
  const featured = plans.findIndex((q) => q.featured);
  useGSAP(() => {
    const last = was.current;
    was.current = { n: plans.length, i, featured };
    const el = ref.current;
    if (!el || !last || reduced()) return;
    const tabs = el.querySelectorAll('.bd-plan-tabs > [role="tab"]');
    if (plans.length > last.n) {
      gsap.fromTo([...tabs].slice(last.n), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: EASE.spring, stagger: 0.05, clearProps: CLEAR });
    }
    if (last.i !== i) {
      const dir = i > last.i ? 1 : -1;
      gsap.fromTo([...el.children].slice(1), { autoAlpha: 0, x: 12 * dir }, { autoAlpha: 1, x: 0, duration: 0.4, ease: EASE.out, stagger: 0.03, overwrite: 'auto', clearProps: CLEAR });
    }
    if (last.featured !== featured) {
      tick(el.querySelector('.bd-plan-tools .bd-icon'), 0.6);
      if (featured >= 0) tick(tabs[featured], 0.88);
    }
  }, { dependencies: [plans.length, i, featured], scope: ref });

  return (
    <div ref={ref} className="bd-fields">
      <div className="bd-plan-tabs" role="tablist" aria-label="Plans">
        {plans.map((q, j) => (
          <button type="button" key={j} role="tab" aria-selected={j === i} className={j === i ? 'on' : ''} onClick={() => setAt(j)}>
            {q.featured && <Star size={12} fill="currentColor" />}{q.plan || `Plan ${j + 1}`}
          </button>
        ))}
        {plans.length < 3 && <button type="button" className="add" onClick={addPlan}><Plus size={13} /> Add plan</button>}
        <span className="bd-plan-tools">
          <button type="button" className={`bd-icon ${p.featured ? 'on' : ''}`} onClick={star} aria-pressed={Boolean(p.featured)} title={p.featured ? 'Recommended' : 'Mark as recommended'} aria-label="Recommended plan"><Star size={14} fill={p.featured ? 'currentColor' : 'none'} /></button>
          {plans.length > 1 && <button type="button" className="bd-icon" onClick={removePlan} title="Remove this plan" aria-label="Remove this plan"><Trash2 size={14} /></button>}
        </span>
      </div>
      <div className="bd-row">
        <input className="bd-input" list="bd-plan-names" placeholder="Plan name" value={p.plan || ''} maxLength={40} onChange={(e) => putPlan({ plan: e.target.value })} aria-label="Plan name" />
        <datalist id="bd-plan-names">{PLANS.map((n) => <option key={n} value={n} />)}</datalist>
        <select className="bd-select" value={x.currency ?? '$'} onChange={(e) => put({ currency: e.target.value })} aria-label="Currency">
          {CURRENCIES.map((c) => <option key={c || 'none'} value={c}>{c || 'No sign'}</option>)}
        </select>
        <select className="bd-select" value={x.period || 'month'} onChange={(e) => put({ period: e.target.value })} aria-label="Billing period">
          {PERIODS.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
        </select>
      </div>
      <Slider value={p.price} label={`${p.plan || 'Plan'} price`} max={niceMax(Math.max(...plans.map((q) => Number(q.price) || 0)))} onChange={(price) => putPlan({ price })} />
      <input className="bd-input" placeholder="Terms, like Monthly, cancel anytime, $1,699 setup" value={p.terms || ''} maxLength={70} onChange={(e) => putPlan({ terms: e.target.value })} aria-label={`${p.plan || 'Plan'} terms`} />
      <Features key={i} value={p.features || []} onChange={(features) => putPlan({ features })} />
      <button type="button" className="bd-pill small" onClick={fillFromMaterial} disabled={fill.busy} title="Write what each plan includes and its terms from your material">
        {fill.busy ? <Loader2 className="bd-spin" size={14} /> : <Wand2 size={14} />} {fill.busy ? 'Reading your material' : 'Fill all plans from your material'}
      </button>
      {fill.error && <p className="bd-muted small">{fill.error}</p>}
      <ButtonText cue={cue} set={set} />
    </div>
  );
}

export function BookingFields({ cue, set }) {
  const x = extraFor('booking', cue);
  const slots = [0, 1, 2].map((i) => x.slots?.[i] || '');
  const put = (patch) => set({ extra: cleanExtra({ ...x, ...patch }) });
  return (
    <div className="bd-fields">
      {slots.map((s, i) => (
        <label className="bd-slot" key={i}>
          <span>Time {i + 1}</span>
          <input className="bd-input" type="datetime-local" value={s} onChange={(e) => put({ slots: slots.map((v, j) => (j === i ? e.target.value : v)).filter(Boolean) })} aria-label={`Time ${i + 1}`} />
        </label>
      ))}
      <label className="bd-slot">
        <span>Meeting</span>
        <select className="bd-select" value={x.length || 30} onChange={(e) => put({ length: Number(e.target.value) })} aria-label="Meeting length">
          {MEETING_LENGTHS.map((m) => <option key={m} value={m}>{m} minutes</option>)}
        </select>
      </label>
      <ButtonText cue={cue} set={set} />
    </div>
  );
}

export function ButtonText({ cue, set }) {
  return <input className="bd-input" placeholder="Button text, like Book the kickoff" maxLength={40} value={cue.button || ''} onChange={(e) => set({ button: e.target.value })} aria-label="Button text" />;
}

export function CompareField({ cue, set }) {
  const x = cue.extra || {};
  return (
    <label className="bd-slot">
      <span>Before</span>
      <Slider value={x.from ?? 0} max={niceMax(Math.max(Number(cue.stat?.value) || 0, x.from || 0))} label="Number before" onChange={(from) => set({ extra: cleanExtra({ ...x, from }) })} />
    </label>
  );
}

export function TimelineField({ cue, set }) {
  const x = cue.extra || {};
  return (
    <label className="bd-slot">
      <span>Label steps</span>
      <select className="bd-select" value={x.unit || 'week'} onChange={(e) => set({ extra: cleanExtra({ ...x, unit: e.target.value }) })} aria-label="Label steps">
        {TIME_UNITS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
      </select>
    </label>
  );
}

// What is included, one per line. The text is kept as typed (blank lines
// included) and only cleaned when saved, so Enter works while typing.
function Features({ value, onChange }) {
  const joined = value.join('\n');
  const [text, setText] = useState(joined);
  useEffect(() => { setText((t) => (t.split('\n').map((l) => l.trim()).filter(Boolean).join('\n') === joined ? t : joined)); }, [joined]);
  return (
    <textarea className="bd-input" rows={3} placeholder={'What is included, one per line, like\nSet up for you\nCancel any time'} aria-label="What is included, one per line"
      value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 5)); }} />
  );
}
