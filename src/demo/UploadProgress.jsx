// What is happening to an uploaded presentation, shown with its own slides: the
// PDF is opened, each slide lands on the stack as it is added, notes are written
// beside them, and the finished deck gets its tick.
import React, { useEffect, useState } from 'react';
import { AudioLines, Check, FileText, Images, NotebookPen, PenLine } from 'lucide-react';

const STAGES = [['open', 'Open', FileText], ['slides', 'Slides', Images], ['notes', 'Notes', NotebookPen], ['ready', 'Ready', Check]];
const EACH = 2600; // how long the notes scene stays on one slide
const LINES = [92, 100, 78, 54];

const size = (ratio = 16 / 9, tall = 96) => ({ height: Math.round(Math.min(tall, 172 / ratio)), width: Math.round(Math.min(172, tall * ratio)) });
const Slide = ({ slide, ...rest }) => <img src={slide.src} alt="" draggable="false" {...rest} style={{ ...size(slide.ratio), ...rest.style }} />;

function Stack({ slides, ready }) {
  // the newest few, newest in front; earlier ones slide back as it lands
  const shown = slides.slice(-4);
  return (
    <div className={`up-stack ${ready ? 'ready' : ''}`}>
      {shown.map((s, i) => {
        const back = shown.length - 1 - i;
        return <span key={s.n} className="up-card" style={{ '--x': `${ready ? (i - (shown.length - 1) / 2) * 42 : -back * 24}px`, '--y': `${ready ? Math.abs(i - (shown.length - 1) / 2) * 5 : back * -5}px`, '--r': `${ready ? (i - (shown.length - 1) / 2) * 5 : -back * 2.5}deg`, '--s': ready ? 0.86 : 1 - back * 0.07, opacity: ready ? 1 : 1 - back * 0.18 }}><Slide slide={s} /></span>;
      })}
      {ready && <span className="up-tick"><Check size={26} strokeWidth={3} /></span>}
    </div>
  );
}

function Notes({ slides }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setAt((n) => n + 1), EACH);
    return () => clearInterval(t);
  }, []);
  const slide = slides[at % slides.length];
  return (
    <div className="up-notes">
      {slide && <span className="up-front" key={`s${at}`}><Slide slide={slide} style={size(slide.ratio, 88)} /><b>{slide.n}</b></span>}
      <span className="up-paper" key={`n${at}`}>
        {LINES.map((w, i) => <i key={w} style={{ '--w': `${w}%`, animationDelay: `${0.15 + i * 0.42}s` }} />)}
        <PenLine className="up-pen" size={17} />
        <span className="up-voice"><AudioLines size={13} /><u /><u /><u /><u /><u /><u /></span>
      </span>
    </div>
  );
}

export default function UploadProgress({ step, done = 0, total = 0, slides }) {
  // the notes come back all at once, so the bar creeps forward without ever claiming to be finished
  const [waited, setWaited] = useState(0);
  useEffect(() => {
    if (step !== 'notes') return undefined;
    const start = Date.now();
    const t = setInterval(() => setWaited((Date.now() - start) / 1000), 500);
    return () => clearInterval(t);
  }, [step]);
  const at = STAGES.findIndex(([id]) => id === step);
  const part = { open: 0.04, slides: 0.06 + (total ? done / total : 0) * 0.54, notes: 0.6 + 0.36 * (1 - Math.exp(-waited / 28)), ready: 1 }[step];
  const [title, hint] = {
    open: ['Opening your PDF', 'This only takes a moment.'],
    slides: [`Adding slide ${Math.min(done + 1, total)} of ${total}`, 'Every slide keeps your exact design.'],
    notes: ['Writing your notes and voice phrases', 'Keep this window open. A long deck can take a minute.'],
    ready: ['Your deck is ready', `${total} ${total === 1 ? 'slide' : 'slides'}, opening now.`],
  }[step];

  return (
    <div className="up">
      <div className="up-scene" aria-hidden="true">
        {step === 'open' && <span className="up-pdf"><i /><i /><i /><b>PDF</b><em /></span>}
        {(step === 'slides' || step === 'ready') && (slides.length ? <Stack slides={slides} ready={step === 'ready'} /> : <span className="up-pdf"><i /><i /><i /><b>PDF</b><em /></span>)}
        {step === 'notes' && <Notes slides={slides} />}
      </div>
      <div className="up-say" role="status" key={step}><strong>{title}</strong><span>{hint}</span></div>
      <span className="sc-bar up-bar" role="progressbar" aria-label="Preparing your presentation" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}><i style={{ transform: `scaleX(${part})` }} /></span>
      <ol className="up-steps">
        {STAGES.map(([id, label, Icon], i) => (
          <li key={id} className={i < at || step === 'ready' ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
            <span>{i < at || step === 'ready' ? <Check size={14} strokeWidth={3} /> : <Icon size={14} />}</span>{label}
          </li>
        ))}
      </ol>
    </div>
  );
}
