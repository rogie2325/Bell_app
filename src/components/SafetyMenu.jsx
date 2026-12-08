import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, Flag, MoreVertical, X } from 'lucide-react';
import { supabase } from '../supabase';

const REASONS = [
  ['harassment', 'Harassment or bullying'],
  ['sexual_content', 'Sexual content'],
  ['minor_safety', 'Someone may be under 18'],
  ['violence', 'Violence or threats'],
  ['hate', 'Hate speech'],
  ['spam', 'Spam or scam'],
  ['other', 'Something else']
];

const pillButton = 'flex items-center gap-2 w-full px-4 py-2 rounded-full text-sm text-white hover:bg-white/20 transition-colors text-left';

// Keeps its own state so opening it does not re-render (and re-attach) the video tiles
const SafetyMenu = ({ participant, roomName, onBlock }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState(REASONS[0][0]);
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const displayName = participant.name || 'this person';

  const closeReport = () => {
    setReporting(false);
    setStatus('');
    setDetails('');
  };

  const submitReport = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus('');
    const { error } = await supabase.from('reports').insert({
      reported_id: participant.identity,
      room_name: roomName,
      reason,
      details: details.trim() || null
    });
    setSubmitting(false);
    setStatus(error ? 'Could not send your report. Please try again.' : 'Report sent. Thank you.');
    if (!error) setTimeout(closeReport, 1500);
  };

  return (
    <div className="absolute top-2 right-2 z-20">
      <button
        type="button"
        onClick={() => setMenuOpen((open) => !open)}
        aria-label={`Safety options for ${displayName}`}
        aria-expanded={menuOpen}
        className="w-8 h-8 flex items-center justify-center rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white hover:bg-black/80"
      >
        <MoreVertical size={16} />
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-2 w-44 p-1 rounded-3xl bg-black/80 backdrop-blur-xl border border-white/20">
          <button
            type="button"
            className={pillButton}
            onClick={() => {
              setMenuOpen(false);
              setReporting(true);
            }}
          >
            <Flag size={16} />
            Report
          </button>
          <button
            type="button"
            className={pillButton}
            onClick={() => {
              setMenuOpen(false);
              onBlock(participant.identity);
            }}
          >
            <Ban size={16} />
            Block
          </button>
        </div>
      )}

      {reporting && createPortal(
        <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={submitReport}
            className="w-full max-w-md p-6 rounded-3xl bg-gray-900/90 backdrop-blur-xl border border-white/20 text-white"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Report {displayName}</h2>
              <button type="button" onClick={closeReport} aria-label="Close" className="p-1 rounded-full hover:bg-white/20">
                <X size={20} />
              </button>
            </div>
            <label htmlFor="report-reason" className="block text-sm mb-1">What happened?</label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full mb-4 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-white"
            >
              {REASONS.map(([value, label]) => (
                <option key={value} value={value} className="text-black">{label}</option>
              ))}
            </select>
            <label htmlFor="report-details" className="block text-sm mb-1">Details (optional)</label>
            <textarea
              id="report-details"
              value={details}
              maxLength={1000}
              rows={3}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full mb-4 px-4 py-2 rounded-3xl bg-white/10 border border-white/20 text-white"
            />
            {status && <p role="status" className="text-sm mb-3">{status}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 rounded-full bg-red-500 hover:bg-red-600 disabled:opacity-60 font-medium"
            >
              {submitting ? 'Sending...' : 'Send report'}
            </button>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
};

export default SafetyMenu;
