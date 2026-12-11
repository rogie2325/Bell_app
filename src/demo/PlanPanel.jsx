// Choose, change or manage the team's plan. Paying happens on Stripe's page.
import React, { useState } from 'react';
import { Check, CreditCard, Loader2, Minus, Plus } from 'lucide-react';
import { PLANS, monthly } from '../../server/plans.mjs';
import { postJson } from './api';
import { Countdown } from './Countdown';
import { useTimeLeft } from './timeLeft';

const money = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
const day = (iso) => new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(new Date(iso));
const LIST = [
  ['solo', 'Just you', 'One presenter, with your calendar, uploads and AI'],
  ['team', '2 to 10 presenters', 'Share presentations and your brand, with admin roles'],
  ['business', 'Up to 30 presenters', 'Everything in Team for a bigger sales floor'],
];

const mine = 'You can still build and edit presentations. Pick a plan to host live calls.';
const USED = {
  device: `This device has already had a free trial. ${mine}`,
  email: `This email has already had a free trial. ${mine}`,
  throwaway: `Free trials need a lasting email address. ${mine}`,
  network: `Too many free trials started on your network today, so yours can start tomorrow. ${mine}`,
};
// `alone`: shown for one person's account rather than inside a team.
export default function PlanPanel({ team, members, waiting, onChanged, offered = ['solo', 'team', 'business'], alone = false }) {
  const plans = LIST.filter(([id]) => offered.includes(id));
  const { billing } = team;
  const paying = ['active', 'trialing', 'past_due', 'ending'].includes(billing.status);
  const [plan, setPlan] = useState(offered.includes(team.plan) ? team.plan : members > 1 && offered.includes('team') ? 'team' : 'solo');
  const [seats, setSeats] = useState(Math.min(10, Math.max(2, members, team.plan === 'team' ? team.seats : 2)));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const count = plan === 'team' ? seats : PLANS[plan].included;
  const price = monthly(plan, count);
  const trial = useTimeLeft(billing.trialEnds);
  // Stripe needs two days' notice to hold back the first payment (server/billing.mjs)
  const early = trial && (trial.days > 2 || (trial.days === 2 && trial.hours >= 1));
  const same = paying && plan === team.plan && count === team.seats;
  const tooSmall = members > count;

  const run = async (action) => {
    setBusy(action); setError('');
    try {
      const out = await postJson('/api/billing', { action, plan, seats: count });
      if (out.url) { window.location.assign(out.url); return; }
      await onChanged();
      setBusy('');
    } catch (e) { setError(e.message); setBusy(''); }
  };
  if (waiting) return <div className="sc-connect" role="status"><Loader2 className="bd-spin" size={28} /><strong>Confirming your payment</strong><p className="bd-muted">This usually takes a few seconds.</p></div>;
  return (
    <div className="tm-form">
      {!paying && trial && <><Countdown until={billing.trialEnds} /><p>Everything is free until {day(billing.trialEnds)}. After that you keep your presentations, and live calls need a plan.</p></>}
      {!paying && !trial && alone && billing.ready && <p><strong>You are on the free version.</strong> {USED[billing.trialUsed] || 'Your presentations and the editor stay yours. Pick a plan to host live calls again.'}</p>}
      {!trial && !billing.ready && <p>Paid plans are not open yet, so everything stays free for now.</p>}
      {billing.status === 'trialing' && billing.until && <p>Your plan is set. Your first payment is on {day(billing.until)}.</p>}
      {billing.status === 'past_due' && <p className="sc-clash">Your last payment did not go through. Update your card to keep your plan.</p>}
      {billing.status === 'ending' && billing.until && <p className="sc-clash">Your plan ends on {day(billing.until)}. Pick a plan below to keep it.</p>}
      <div className="pl-list" role="radiogroup" aria-label="Plans">
        {plans.map(([id, who, what]) => (
          <div key={id} className={`pl-plan ${plan === id ? 'on' : ''}`}>
            <button type="button" role="radio" aria-checked={plan === id} onClick={() => setPlan(id)}>
              <span><strong>{PLANS[id].name}</strong><em>{who}</em><small>{what}</small></span>
              <b>{money(monthly(id, id === 'team' ? seats : PLANS[id].included))}<small>a month</small></b>
            </button>
            {id === 'team' && plan === 'team' && (
              <div className="pl-seats">
                <span>Presenters <small>{money(PLANS.team.base)} for the first 2, then {money(PLANS.team.extra)} each</small></span>
                <button type="button" className="bd-icon" onClick={() => setSeats(seats - 1)} disabled={seats <= 2} aria-label="One presenter fewer"><Minus size={15} /></button>
                <output aria-live="polite">{seats}</output>
                <button type="button" className="bd-icon" onClick={() => setSeats(seats + 1)} disabled={seats >= 10} aria-label="One more presenter"><Plus size={15} /></button>
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="bd-muted small">{tooSmall ? `Your team has ${members} people, so this plan is too small.` : early && !paying && billing.ready ? `Guests are always free. Pick a plan now and you pay nothing until ${day(billing.trialEnds)}.` : 'Guests are always free. Cancel any time.'} More than 30 presenters? <a href="mailto:elijah@bell-live.app?subject=Bell%20Live%20Enterprise">Contact us about Enterprise</a>.</p>
      {error && <p className="bd-error" role="alert">{error}</p>}
      {billing.ready && <div className="sc-foot">
        {paying ? <button type="button" className="bd-pill small ghost" onClick={() => run('portal')} disabled={Boolean(busy)}><CreditCard size={14} /> Card, receipts and cancelling</button> : <span />}
        <button type="button" className="bd-pill primary" onClick={() => run(paying ? 'change' : 'checkout')} disabled={Boolean(busy) || same || tooSmall}>
          {busy ? <Loader2 className="bd-spin" size={15} /> : same ? <Check size={15} /> : <CreditCard size={15} />} {same ? 'Your plan' : `${paying ? 'Change to' : 'Start'} ${PLANS[plan].name}, ${money(price)} a month`}
        </button>
      </div>}
    </div>
  );
}
