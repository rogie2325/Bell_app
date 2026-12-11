// Profile > Plan: the free trial's countdown, then this member's plan. Also the
// pill on the studio home that leads here.
import React, { useCallback, useEffect, useState } from 'react';
import { Hourglass, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { postJson } from './api';
import PlanPanel from './PlanPanel';
import { shortLeft, useTimeLeft } from './timeLeft';
import './schedule.css';

// several places ask at once (the tab, its meter, the pill): one request answers them all
let asking = null;
const ask = () => (asking ??= postJson('/api/billing', { action: 'status' }).finally(() => { asking = null; }));
const LIVE = ['active', 'trialing'];

// `paid`: just back from Stripe, so wait for its confirmation rather than trust the address.
export default function AccountPlan({ paid = false }) {
  const [st, setSt] = useState(null);
  const [waiting, setWaiting] = useState(paid);
  const [error, setError] = useState('');
  const load = useCallback(() => ask().then((s) => { setSt(s); setError(''); return s; }), []);
  const retry = () => load().catch((e) => setError(e.message));
  useEffect(() => {
    let on = true;
    let tries = 0;
    const look = async () => {
      const s = await load().catch((e) => { if (on) setError(e.message); return null; });
      if (!on || !paid) return;
      tries += 1;
      if (LIVE.includes(s?.status) || tries > 20) setWaiting(false); else setTimeout(look, 1500);
    };
    look();
    return () => { on = false; };
  }, [load, paid]);

  if (!st) return error
    ? <div className="sc-connect"><p className="bd-error" role="alert">{error}</p><button type="button" className="bd-pill small" onClick={retry}>Try again</button></div>
    : <div className="bd-loading"><Loader2 className="bd-spin" size={20} aria-label="Loading your plan" /></div>;

  const admin = st.why === 'admin';
  if (admin && Date.parse(st.trialEnds) < Date.now()) return <div className="sc-connect"><ShieldCheck size={32} aria-hidden="true" /><strong>You are an admin</strong><p className="bd-muted">Everything in Bell Live stays free on your account.</p></div>;
  if (st.role !== 'owner') return <div className="sc-connect"><strong>{st.calls ? 'Your team has a plan' : 'Your team has no plan right now'}</strong><p className="bd-muted">{st.calls ? 'Live calls are included for you.' : 'You can still open and edit your presentations. Ask your team’s owner to pick a plan for live calls.'}</p></div>;
  return (
    <>
      {admin && <p className="bd-muted small cd-admin"><ShieldCheck size={15} aria-hidden="true" /> You are an admin, so your account stays free. This is what members see.</p>}
      <PlanPanel key={`${st.plan}-${st.seats}-${st.status}`} alone offered={st.plans} members={st.members} waiting={waiting} onChanged={load}
        team={{ plan: st.plan, seats: st.seats, billing: { trialEnds: st.trialEnds, trialUsed: st.trialUsed, ready: st.ready && !admin, status: st.status, until: st.until } }} />
    </>
  );
}

// Beside Sign out on the Plan tab: how much of the month's AI is used.
export function AiMeter() {
  const [st, setSt] = useState(null);
  useEffect(() => { ask().then(setSt).catch(() => {}); }, []);
  if (!st) return null;
  if (st.why === 'admin') return <span className="bd-muted small">No AI limit on your account</span>;
  if (st.ai === null || st.ai === undefined) return null;
  return (
    <div className="ai-meter" role="meter" aria-label="AI used this month" aria-valuemin={0} aria-valuemax={100} aria-valuenow={st.ai} title="Starts again on the 1st of each month">
      <span>AI used this month <b>{st.ai}%</b></span>
      <i><u style={{ width: `${st.ai}%` }} className={st.ai >= 90 ? 'high' : ''} /></i>
    </div>
  );
}

// On the studio home: how much of the trial is left, then (without a plan) the way to one.
export function PlanPill() {
  const [st, setSt] = useState(null);
  const left = useTimeLeft(st?.trialEnds);
  const over = Boolean(st) && !left;
  // asked again the moment a trial runs out
  useEffect(() => { ask().then(setSt).catch(() => {}); }, [over]);
  const trial = left && ['trial', 'admin'].includes(st.why);
  if (!st || (!trial && st.calls)) return null;
  return (
    <button type="button" className="cd-pill" onClick={() => window.dispatchEvent(new Event('bell:plan'))}>
      {trial ? <><Hourglass size={15} aria-hidden="true" /> {shortLeft(left)} of free trial left</> : <><Sparkles size={15} aria-hidden="true" /> Free version. Pick a plan for live calls</>}
    </button>
  );
}
