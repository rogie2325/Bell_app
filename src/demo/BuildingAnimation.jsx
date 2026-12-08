// Shown in the preview while the AI builds a deck: slides assembling into a
// stack, plus the stages of the build. Stages advance on a timer as a guide;
// the real finish comes when the response lands.
import React, { useEffect, useRef, useState } from 'react';
import { Check, FileSearch, Palette, PenLine, UserRoundSearch } from 'lucide-react';
import { useGSAP, reveal, pop } from './motion';

const STAGES = [
  { Icon: FileSearch, label: 'Reading your material' },
  { Icon: UserRoundSearch, label: 'Understanding the prospect' },
  { Icon: PenLine, label: 'Writing the story' },
  { Icon: Palette, label: 'Designing the visuals' },
];
const STAGE_SECONDS = 7;

export default function BuildingAnimation() {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setElapsed((Date.now() - start) / 1000), 250);
    return () => clearInterval(id);
  }, []);
  const current = Math.min(STAGES.length - 1, Math.floor(elapsed / STAGE_SECONDS));
  const ref = useRef(null);

  // the stage list and timer rise in once
  useGSAP(() => {
    reveal('.bd-build-steps li', { y: 10, stagger: 0.08, delay: 0.2 });
    reveal('.bd-build-time', { y: 6, delay: 0.55 });
  }, { scope: ref });
  // a stage starting (and the one it finishes) springs its dot
  useGSAP(() => {
    const dots = ref.current?.querySelectorAll(current > 0 ? `li.now .bd-build-dot, li:nth-child(${current}) .bd-build-dot` : 'li.now .bd-build-dot');
    if (dots?.length) pop(dots, { from: 0.5, delay: current > 0 ? 0 : 0.5 });
  }, { scope: ref, dependencies: [current] });

  return (
    <div className="bd-build" ref={ref} role="status" aria-live="polite">
      <div className="bd-build-stack" aria-hidden="true">
        <div className="bd-slide s3"><span className="sk w60" /><span className="sk w40" /></div>
        <div className="bd-slide s2">
          <span className="sk w50" />
          <div className="bd-slide-flow"><i /><b /><i /><b /><i /></div>
        </div>
        <div className="bd-slide s1">
          <span className="sk tag" />
          <span className="sk w70 tall" />
          <span className="sk w50" />
          <div className="bd-slide-bars"><i /><i /><i /><i /></div>
        </div>
        <span className="bd-build-spark" />
      </div>
      <ol className="bd-build-steps">
        {STAGES.map(({ Icon, label }, i) => (
          <li key={label} className={i < current ? 'done' : i === current ? 'now' : ''}>
            <span className="bd-build-dot">{i < current ? <Check size={12} strokeWidth={3} /> : <Icon size={13} />}</span>
            {label}
          </li>
        ))}
      </ol>
      <span className="bd-build-time">{Math.floor(elapsed)}s</span>
    </div>
  );
}
