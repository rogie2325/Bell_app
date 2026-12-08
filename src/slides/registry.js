// Maps cue kinds to their visual and footprint. Kept apart from the components
// so React fast refresh keeps working on visuals.jsx.
import { Bars, Gauge, Medallion, Orbit, Rings, Steps } from './visuals';

// Which visual a cue gets; a kind with no data falls back to the medallion.
export function visualKind(cue) {
  const k = cue?.kind;
  if (k === 'stat' && cue.stat && Number.isFinite(Number(cue.stat.value))) return 'stat';
  if (k === 'flow' && cue.steps?.length) return 'flow';
  if (k === 'bars' && cue.items?.length) return 'bars';
  if (k === 'orbit' && cue.chips?.length) return 'orbit';
  if (k === 'cta') return 'cta';
  return 'title';
}

// Native footprint of each visual (A geometry), used to fit it into a call layout.
export const FOOTPRINT = {
  title: [780, 620], flow: [960, 520], stat: [520, 520], orbit: [940, 500], bars: [800, 690], cta: [660, 660],
};

export const VISUALS = { title: Medallion, flow: Steps, stat: Gauge, orbit: Orbit, bars: Bars, cta: Rings };
