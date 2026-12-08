// Remotion entry for the five presentation templates: DE = sales (Decode),
// CR = creativity (Editorial), AN = analytics (Voice of Customer), IG = data
// (Infographic), IN = innovation (Product review). "x" ids add the in-call overlays, and
// "e" ids are the hard cases from edge.js (for example ANe3, ANe3x).
import React from 'react';
import { Composition } from 'remotion';
import { ModeSlide } from '../src/slides/ModeSlide';
import { DURATION, FPS } from '../src/slides/motion';
import { SAMPLE_CHROME, SAMPLE_COLLAB, SAMPLE_CUES, SAMPLE_THEME } from './sample';
import { EDGE_COLLAB, EDGE_CUES, EDGE_THEMES } from './edge';

const MODES = { DE: 'sales', CR: 'creativity', AN: 'analytics', IG: 'data', IN: 'innovation' };
const SAMPLE_LOOK = { photo: 'https://picsum.photos/seed/bellroof/1400/900', color: '#2563eb', shape: 'round' };
// "P" ids: single pieces customized on their own (a tile, a card, a bar, a circle)
const PIC = 'https://picsum.photos/seed/bellroof/1400/900';
const SAMPLE_PARTS = { parts: { 'stone-1': { color: '#2563eb', shape: 'round' }, 'stone-3': { photo: PIC }, 'step-2': { color: '#e11d48', shape: 'soft' }, 'bar-2': { color: '#16a34a' }, result: { color: '#7c3aed', shape: 'round' }, picture: { photo: PIC }, 'circle-2': { shape: 'soft', color: '#2563eb' }, 'number-box': { color: '#111111' }, button: { color: '#e11d48', shape: 'square' } } };
// "V-<style>" ids: the sample slides in each style from the library
const VARIANT_SAMPLES = [
  ['statement', 1, null], ['quote', 1, null], ['ring', 3, null], ['compare', 3, { from: 200 }],
  ['timeline', 2, { unit: 'week' }], ['checklist', 2, null], ['hbars', 5, null], ['donut', 5, null], ['grid', 4, null],
  ['pricing', 6, { plan: 'Growth', price: 1699, currency: '$', period: 'month', features: ['3 campaign themes at once', 'Up to 12 videos a month', 'Weekly PDF report', 'Cancel with 7 days notice'] }],
  ['pricing', 6, { currency: '$', period: 'month', plans: [{ plan: 'Start', price: 899, terms: 'Monthly, cancel anytime', features: ['1 campaign theme', 'Up to 4 videos', 'Weekly report'] }, { plan: 'Growth', price: 1699, featured: true, terms: 'Monthly, $1,699 setup, 3 month minimum', features: ['Everything in Start', '3 campaign themes', 'Up to 12 videos', 'Weekly report', 'Priority support'] }, { plan: 'Scale', price: 5599, terms: 'Annual, billed monthly', features: ['10 campaign themes', 'Up to 40 videos', 'Dedicated contact'] }] }, 'plans3'],
  ['booking', 6, { slots: ['2026-01-13T10:00', '2026-01-14T14:00', '2026-01-15T11:30'], length: 30 }],
];
const outlineOf = (cues) => cues.map((c) => ({ kind: c.kind, eyebrow: c.eyebrow, title: c.title }));
const EDGE_CHROME = { roomTitle: 'Brightline for Northwind Roofing and Restoration', count: 3, presenterName: 'Alexandria', guestName: 'Dana', guestInitials: 'DO' };

function pair(id, props) {
  return [
    <Composition key={id} id={id} component={ModeSlide} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} defaultProps={props} />,
    <Composition key={`${id}x`} id={`${id}x`} component={ModeSlide} durationInFrames={DURATION} fps={FPS} width={1920} height={1080}
      defaultProps={{ ...props, layout: 'call', chrome: props.collab === EDGE_COLLAB ? EDGE_CHROME : SAMPLE_CHROME }} />,
  ];
}

export function ModesRoot() {
  const total = SAMPLE_CUES.length;
  const edgeTotal = EDGE_CUES.length;
  return (
    <>
      {Object.entries(MODES).flatMap(([key, mode]) => [
        ...SAMPLE_CUES.flatMap((cue, i) => pair(`${key}${i + 1}`, { cue, mode, theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: i, total, outline: outlineOf(SAMPLE_CUES) })),
        // "L" ids: the same sample slides with a presenter look (photo, colour, corners)
        ...SAMPLE_CUES.flatMap((cue, i) => pair(`${key}L${i + 1}`, { cue: { ...cue, look: SAMPLE_LOOK }, mode, theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: i, total, outline: outlineOf(SAMPLE_CUES) })),
        ...VARIANT_SAMPLES.flatMap(([variant, i, extra, name]) => pair(`${key}V-${name || variant}`, { cue: { ...SAMPLE_CUES[i], variant, ...(extra ? { extra } : {}) }, mode, theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: i, total, outline: outlineOf(SAMPLE_CUES) })),
        ...SAMPLE_CUES.flatMap((cue, i) => pair(`${key}P${i + 1}`, { cue: { ...cue, look: SAMPLE_PARTS }, mode, theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: i, total, outline: outlineOf(SAMPLE_CUES) })),
        ...EDGE_CUES.flatMap((cue, i) => pair(`${key}e${i + 1}`, { cue, mode, theme: EDGE_THEMES[i % EDGE_THEMES.length], collab: EDGE_COLLAB, index: i, total: edgeTotal, outline: outlineOf(EDGE_CUES) })),
      ])}
    </>
  );
}
