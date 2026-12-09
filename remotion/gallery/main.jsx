/* eslint-disable react-refresh/only-export-components -- app entry, no exports */
// Template gallery: the five Bell Live templates (rebuilt from Figma community
// decks) playing the Plaith x Molsbee deck. Built into a single HTML file.
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Player, Thumbnail } from '@remotion/player';
import { Play, Pause, RotateCcw, Video, Presentation, BarChart3, Palette, Rocket, Target, PieChart } from 'lucide-react';
import { ModeSlide as Slide } from '../../src/slides/ModeSlide';
import { DURATION, FPS, LAST_FRAME } from '../../src/slides/motion';
import { MODES } from '../../src/presentation/modes';
import { SAMPLE_CHROME, SAMPLE_COLLAB, SAMPLE_CUES, SAMPLE_THEME } from '../sample';

const MODE_ICONS = { sales: Target, analytics: BarChart3, creativity: Palette, data: PieChart, innovation: Rocket };
// Figma Community decks each template is rebuilt from (all CC BY 4.0).
const CREDITS = [
  ['Results', 'Decode Template by Katya Kovalenko'],
  ['Creativity', 'Editorial Proposal Deck by Alina'],
  ['Analytics', 'Voice of Customer Report Template'],
  ['Visual', 'Free Infographic Slide Templates'],
  ['Innovation', 'Mobile Strategy Review'],
];
const KIND = {
  title: ['Title', 'The headline builds in and the template\'s signature visual settles behind it. For openers and section statements.'],
  flow: ['Steps', 'Each step lands in order and the connectors draw between them.'],
  stat: ['Big number', 'The figure counts up to its final value with a line saying what it measures.'],
  orbit: ['Connections', 'The tools you connect to gather around your logo, then keep moving gently while you talk.'],
  bars: ['Bar chart', 'Bars rise from the baseline, values fade in and the recommended one stands out.'],
  cta: ['Call to action', 'Your next step on a button: it pops in, a pointer clicks it, and a soft halo keeps breathing.'],
};
const total = SAMPLE_CUES.length;
const propsFor = (i, mode, view) => ({
  cue: SAMPLE_CUES[i], mode, theme: SAMPLE_THEME, collab: SAMPLE_COLLAB, index: i, total,
  header: { left: 'Plaith × Molsbee Roofing', page: String(i + 1).padStart(2, '0') },
  ...(view === 'call' ? { layout: 'call', chrome: SAMPLE_CHROME } : {}),
});

function App() {
  const [mode, setMode] = useState('sales');
  const [view, setView] = useState('slide');
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const player = useRef(null);
  const first = useRef(true);

  // Replays the animation whenever the slide, mode or view changes (not on first load,
  // which opens on the settled frame so the page is complete at rest).
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const p = player.current;
    if (p) { p.seekTo(0); p.play(); }
  }, [index, mode, view]);
  useEffect(() => {
    const p = player.current;
    if (!p) return undefined;
    let t;
    const onEnded = () => { if (auto) t = setTimeout(() => setIndex((i) => (i + 1) % total), 1400); };
    p.addEventListener('ended', onEnded);
    return () => { clearTimeout(t); p.removeEventListener('ended', onEnded); };
  }, [auto]);

  const replay = () => { const p = player.current; if (p) { p.seekTo(0); p.play(); } };
  const toggleAuto = () => { setAuto((a) => !a); if (!auto) replay(); };
  const cue = SAMPLE_CUES[index];
  const [kindName, kindText] = KIND[cue.kind] || KIND.title;
  const m = MODES.find((x) => x.id === mode);

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <p className="eyebrow">Bell Live</p>
          <h1>Five presentation templates</h1>
          <p className="lede">Your Plaith &times; Molsbee Roofing deck in five templates rebuilt from Figma decks and animated in Remotion. Pick what the prospect values and the whole deck changes template. In the studio you can click any slide to add a photo or change its color and corners.</p>
        </div>
      </header>

      <section className="controls" aria-label="Template controls">
        <div className="seg" role="radiogroup" aria-label="What the prospect values">
          {MODES.map((x) => {
            const Icon = MODE_ICONS[x.id];
            return (
              <button type="button" key={x.id} role="radio" aria-checked={mode === x.id} className={mode === x.id ? 'on' : ''} onClick={() => setMode(x.id)}>
                <Icon size={15} aria-hidden="true" /> {x.label}
              </button>
            );
          })}
        </div>
        <div className="seg" role="radiogroup" aria-label="View">
          <button type="button" role="radio" aria-checked={view === 'slide'} className={view === 'slide' ? 'on alt' : ''} onClick={() => setView('slide')}><Presentation size={15} aria-hidden="true" /> Slide</button>
          <button type="button" role="radio" aria-checked={view === 'call'} className={view === 'call' ? 'on alt' : ''} onClick={() => setView('call')}><Video size={15} aria-hidden="true" /> In the call</button>
        </div>
        <div className="actions">
          <button type="button" className="pill" onClick={replay}><RotateCcw size={15} aria-hidden="true" /> Replay</button>
          <button type="button" className={`pill ${auto ? 'primary' : ''}`} onClick={toggleAuto} aria-pressed={auto}>
            {auto ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />} {auto ? 'Stop' : 'Play the deck'}
          </button>
        </div>
      </section>

      <section className="stage" aria-label={`Slide ${index + 1}: ${cue.title}`}>
        <div className="frame">
          <Player
            ref={player}
            component={Slide}
            inputProps={propsFor(index, mode, view)}
            durationInFrames={DURATION}
            fps={FPS}
            compositionWidth={1920}
            compositionHeight={1080}
            initialFrame={LAST_FRAME}
            style={{ width: '100%', height: '100%' }}
            controls={false}
            loop={false}
            clickToPlay={false}
            doubleClickToFullscreen={false}
            spaceKeyToPlayOrPause={false}
            moveToBeginningWhenEnded={false}
          />
        </div>
        <div className="about">
          <span className="chip">{String(index + 1).padStart(2, '0')} &middot; {kindName}</span>
          <p>{kindText}</p>
          <p className="note">{m.label} uses the {m.style} template: {m.blurb.toLowerCase()}. Every entrance settles within three seconds, then holds while you talk.</p>
        </div>
      </section>

      <section aria-label="All slides">
        <h2>The deck</h2>
        <ol className="grid">
          {SAMPLE_CUES.map((c, i) => (
            <li key={c.id}>
              <button type="button" className={`thumb ${i === index ? 'on' : ''}`} onClick={() => setIndex(i)} aria-current={i === index ? 'true' : undefined} aria-label={`Show slide ${i + 1}: ${c.title}`}>
                <Thumbnail component={Slide} inputProps={propsFor(i, mode, 'slide')} compositionWidth={1920} compositionHeight={1080} frameToDisplay={LAST_FRAME} durationInFrames={DURATION} fps={FPS} style={{ width: '100%', aspectRatio: '16 / 9', display: 'block' }} />
              </button>
              <span className="cap"><b>{String(i + 1).padStart(2, '0')}</b> {(KIND[c.kind] || KIND.title)[0]}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="foot">Template credits (CC BY 4.0, Figma Community): {CREDITS.map(([k, v], i) => <span key={k}>{i ? ' · ' : ''}{k}: {v}</span>)}.</footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
