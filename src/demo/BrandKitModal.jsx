// "Your brand": the presenter's website, product logo and colors, set once and
// used by every presentation they build.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Globe, Loader2, Palette, X } from 'lucide-react';
import { postJson } from './api';
import { saveBrandKit } from './brandKit';

export function BrandMark({ kit, size = 22 }) {
  if (kit?.logo) return <img className="bd-brandkit-mark" src={kit.logo} alt="" style={{ width: size, height: size }} />;
  return <Palette size={Math.round(size * 0.75)} />;
}

export default function BrandKitModal({ kit, onSaved, onClose }) {
  const [draft, setDraft] = useState(kit);
  const [state, setState] = useState({ status: 'idle', error: '' });
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const lookUp = async () => {
    if (!draft.website.trim()) return;
    setState({ status: 'busy', error: '' });
    try {
      const { logo, colors } = await postJson('/api/demo/brand', { website: draft.website });
      setDraft((d) => ({ ...d, logo: logo || '', brandColors: colors?.length ? colors : d.brandColors }));
      setState({ status: 'idle', error: logo ? '' : 'No logo found on that site. Colors were updated.' });
    } catch (e) { setState({ status: 'idle', error: e.message }); }
  };
  const save = async () => {
    setState({ status: 'saving', error: '' });
    onSaved(await saveBrandKit(draft));
    onClose();
  };

  return createPortal(
    <div className="bd-modal-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bd-modal bd-brandkit" role="dialog" aria-modal="true" aria-label="Your brand">
        <header>
          <span className="bd-modal-icon"><Palette size={16} /></span>
          <div>
            <strong>Your brand</strong>
            <span className="bd-muted small">Every new presentation starts with this. Your logo sits at the centre of the connections slide.</span>
          </div>
          <button type="button" className="bd-icon" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </header>
        <div className="bd-brandkit-row">
          <span className="bd-brandkit-logo">{draft.logo ? <img src={draft.logo} alt="Your product logo" /> : <Globe size={20} />}</span>
          <input className="bd-input" placeholder="Your company website" value={draft.website}
            onChange={(e) => setDraft((d) => ({ ...d, website: e.target.value }))}
            onKeyDown={(e) => { if (e.key === 'Enter') lookUp(); }} />
          <button type="button" className="bd-pill small" onClick={lookUp} disabled={!draft.website.trim() || state.status === 'busy'}>
            {state.status === 'busy' ? <Loader2 className="bd-spin" size={14} /> : <Palette size={14} />} {draft.logo ? 'Refresh' : 'Get logo'}
          </button>
        </div>
        {draft.brandColors.length > 0 && (
          <span className="bd-swatches">{draft.brandColors.map((c) => <i key={c} style={{ background: c }} title={c} />)}</span>
        )}
        {state.error && <p className="bd-error">{state.error}</p>}
        <button type="button" className="bd-pill primary" onClick={save} disabled={state.status === 'saving'}>
          {state.status === 'saving' ? <Loader2 className="bd-spin" size={15} /> : <Check size={15} />} Save brand
        </button>
      </div>
    </div>,
    document.body,
  );
}
