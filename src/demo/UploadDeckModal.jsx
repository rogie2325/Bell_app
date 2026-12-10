// Upload a finished presentation and present it exactly as designed.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FileUp, Loader2, Upload, Wand2, X } from 'lucide-react';
import { saveDeck } from './api';
import { deckFromPdf, fileKind, MAX_PAGES } from './uploadDeck';
import './schedule.css';

const OTHER = {
  pptx: 'In PowerPoint, choose File, Export, PDF, then upload that PDF.',
  ppt: 'In PowerPoint, choose File, Export, PDF, then upload that PDF.',
  key: 'In Keynote, choose File, Export To, PDF, then upload that PDF.',
  odp: 'Export it as a PDF, then upload that PDF.',
};

export default function UploadDeckModal({ onClose, onDone, onRemake }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [step, setStep] = useState(null);
  const [error, setError] = useState('');
  const [other, setOther] = useState('');
  const [made, setMade] = useState(null);
  const working = Boolean(step);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !working) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, working]);

  const take = async (file) => {
    if (input.current) input.current.value = '';
    if (!file || working) return;
    setError(''); setOther('');
    const kind = fileKind(file);
    if (OTHER[kind]) { setOther(kind); return; }
    if (kind !== 'pdf') { setError('Upload your presentation as a PDF.'); return; }
    setStep({ step: 'slides', done: 0, total: 0 });
    try {
      const out = await deckFromPdf(file, setStep);
      const row = await saveDeck({
        title: out.title, template: 'product-demo', brief: out.brief,
        prospect: { company: '', contact: '', role: '', industry: '', website: '', pains: '', goals: '', notes: '', value: 'sales', valueWhy: '', own: true },
        deck: { cues: out.cues, mode: 'sales', theme: null, collab: null },
      });
      if (out.warning) setMade({ row, warning: out.warning }); else onDone(row);
    } catch (e) { setError(e.message || 'That presentation could not be uploaded.'); } finally { setStep(null); }
  };

  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget && !working) onClose(); }}>
      <div className="bd-modal sc-modal" role="dialog" aria-modal="true" aria-label="Upload a presentation">
        <header>
          <span className="bd-modal-icon"><FileUp size={16} /></span>
          <div><strong>Upload a presentation</strong><span className="bd-muted small">Present your own slides, exactly as designed</span></div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close" disabled={working}><X size={16} /></button>
        </header>
        {made ? (
          <div className="sc-connect">
            <span className="sc-tick"><Check size={26} /></span>
            <p className="bd-muted">{made.warning}</p>
            <button type="button" className="bd-pill primary" onClick={() => onDone(made.row)}>Open my slides</button>
          </div>
        ) : working ? (
          <div className="sc-connect" role="status">
            <Loader2 className="bd-spin" size={30} />
            <strong>{step.step === 'slides' ? (step.total ? `Adding slide ${Math.min(step.done + 1, step.total)} of ${step.total}` : 'Opening your PDF') : 'Writing your notes and voice phrases'}</strong>
            <span className="sc-bar"><i style={{ transform: `scaleX(${step.step === 'notes' ? 0.9 : step.total ? (step.done / step.total) * 0.8 : 0.03})` }} /></span>
            <p className="bd-muted small">Keep this window open. Notes can take a minute on a long deck.</p>
          </div>
        ) : (
          <>
            <button type="button" className={`sc-drop ${over ? 'over' : ''}`} onClick={() => input.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files?.[0]); }}>
              <Upload size={26} />
              <strong>Drop your PDF here, or click to choose</strong>
              <span className="bd-muted small">Up to {MAX_PAGES} slides and 20 MB. AI writes your private notes and voice phrases.</span>
            </button>
            <input ref={input} type="file" accept=".pdf,.pptx,.ppt,.key,.odp" hidden onChange={(e) => take(e.target.files?.[0])} />
            {other && (
              <div className="sc-other" role="status">
                <p><strong>To keep it looking exactly the same, Bell needs a PDF.</strong> {OTHER[other]}</p>
                {other === 'pptx' && <button type="button" className="bd-pill small" onClick={onRemake}><Wand2 size={14} /> Or let AI remake it in Bell's style</button>}
              </div>
            )}
          </>
        )}
        {error && <p className="bd-error" role="alert">{error}</p>}
      </div>
    </div>,
    document.body,
  );
}
