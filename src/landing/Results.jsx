// Results: a miniature of the app's Results panel for two example calls.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { BarChart3, CalendarCheck } from 'lucide-react';
import { prevWeekdays, slotDays } from './exampleDeck';
import { gsap, Flip, Q, useGSAP, fadeFallback, revealUp, reduced } from './anim';

const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const at = (d, h, m = 0) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x; };
const [dayA, dayB] = prevWeekdays(2);
const CALLS = [
  { id: 'a', when: fmt.format(at(dayA, 15)), votes: [['Pilot', []], ['Growth', ['Dana', 'Sam']], ['Scale', ['Lee']]], booking: { when: fmt.format(at(slotDays[0], 14)), who: 'Dana' } },
  { id: 'b', when: fmt.format(at(dayB, 11)), votes: [['Pilot', ['Ari']], ['Growth', ['Kim', 'Jo', 'Noor']], ['Scale', []]], booking: { when: fmt.format(at(slotDays[0], 10)), who: 'Kim' } },
];

export default function Results() {
  const root = useRef(null);
  const tabs = useRef([]);
  const flipState = useRef(null);
  const [active, setActive] = useState(0);
  const call = CALLS[active];
  const max = Math.max(...call.votes.map(([, v]) => v.length), 1);

  useGSAP(() => {
    const q = gsap.utils.selector(root);
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      revealUp(root.current);
      gsap.from(q('.res-fill'), { scaleX: 0, transformOrigin: 'left center', stagger: 0.12, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: q('.res-panel')[0], start: 'top 80%', once: true } });
      gsap.from(q('.res-names'), { autoAlpha: 0, stagger: 0.12, duration: 0.3, delay: 0.3, scrollTrigger: { trigger: q('.res-panel')[0], start: 'top 80%', once: true } });
    });
    mm.add(Q.reduce, () => fadeFallback(root.current));
    return () => mm.revert();
  }, { scope: root });

  useLayoutEffect(() => {
    if (!flipState.current) return;
    const s = flipState.current;
    flipState.current = null;
    if (reduced()) return;
    Flip.from(s, { duration: 0.35, ease: 'power3.inOut' });
    gsap.fromTo(root.current.querySelectorAll('.res-fill'), { scaleX: 0 }, { scaleX: 1, transformOrigin: 'left center', duration: 0.5, stagger: 0.08, ease: 'power3.out', clearProps: 'transform' });
  }, [active]);

  const choose = (i) => {
    if (i === active) return;
    flipState.current = Flip.getState(root.current.querySelector('.res-ind'));
    setActive(i);
  };
  const onKey = (e) => {
    const n = CALLS.length;
    let i = null;
    if (e.key === 'ArrowRight') i = (active + 1) % n;
    if (e.key === 'ArrowLeft') i = (active - 1 + n) % n;
    if (e.key === 'Home') i = 0;
    if (e.key === 'End') i = n - 1;
    if (i === null) return;
    e.preventDefault();
    choose(i);
    tabs.current[i]?.focus();
  };

  return (
    <section ref={root} className="lp-section rs" id="results" aria-labelledby="results-title">
      <div className="lp-container res-grid">
        <div className="res-copy">
          <h2 id="results-title" className="lp-h2" data-reveal>Every vote and booking, saved.</h2>
          <p className="lp-lead" data-reveal>Open Results on any deck to see each call: a bar for every plan with the names of who picked it, and the times guests booked.</p>
        </div>
        <div className="res-panelwrap" data-reveal>
          <p className="lp-caption res-label">Example</p>
          <div className="res-panel">
            <div className="res-top">
              <span className="res-title"><BarChart3 size={18} aria-hidden="true" /> Results</span>
              <div className="res-tabs" role="tablist" aria-label="Example calls" onKeyDown={onKey}>
                {CALLS.map((c, i) => (
                  <button key={c.id} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`res-tab-${c.id}`}
                    aria-selected={i === active} aria-controls="res-tabpanel" tabIndex={i === active ? 0 : -1}
                    className={`res-tab${i === active ? ' is-on' : ''}`} onClick={() => choose(i)}>
                    {i === active && <span className="res-ind" data-flip-id="res-ind" aria-hidden="true" />}
                    <span className="res-tab-text">{c.when}</span>
                  </button>
                ))}
              </div>
            </div>
            <div id="res-tabpanel" role="tabpanel" aria-labelledby={`res-tab-${call.id}`} className="res-body">
              <p className="res-q">Pick the plan that fits Northwind</p>
              <ul className="res-bars">
                {call.votes.map(([plan, names]) => (
                  <li key={plan} className="res-bar">
                    <span className="res-plan">{plan}</span>
                    <span className="res-track"><span className="res-fill" style={{ width: `${Math.max(names.length / max, 0.02) * 100}%` }} /></span>
                    <span className="res-n">{names.length}</span>
                    <span className="res-names">{names.length ? names.join(', ') : 'No votes'}</span>
                  </li>
                ))}
              </ul>
              <div className="res-book">
                <CalendarCheck size={18} aria-hidden="true" />
                <span className="res-book-when">{call.booking.when}</span>
                <span className="res-book-who">{call.booking.who}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
