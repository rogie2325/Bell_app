// The live-call layer from the Figma "In the call" frames: room badge, connection
// badge, presenter camera tile, guest card and the dock. Drawn on the studio
// preview so the closer sees the slide exactly as it looks during the call.
import React from 'react';
import { Mic, MonitorUp, PhoneOff, Presentation, Sparkles, User, Video } from 'lucide-react';
import { INTER } from './fonts';
import { diag } from './color';
import { rise } from './motion';

const initials = (name = '') => name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'G';

function Badge({ dark, children, style }) {
  return (
    <div style={{
      position: 'absolute', top: 40, height: 48, display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px', borderRadius: 999,
      background: dark ? 'rgba(14, 9, 6, 0.42)' : 'rgba(255, 255, 255, 0.78)', boxShadow: '0 8px 24px rgba(18, 20, 41, 0.12)', whiteSpace: 'nowrap', ...style,
    }}>
      <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#22c55e', flex: 'none' }} />
      {children}
    </div>
  );
}

const SPECTRUM = [6, 13, 18, 11, 7];

export function CallChrome({ tk, theme, chrome, width, height, frame }) {
  const dark = tk.dark;
  const ink = dark ? '#fff7f1' : '#12142a';
  const muted = dark ? 'rgba(255, 247, 241, 0.62)' : '#6b7091';
  const grad = `linear-gradient(90deg, ${theme.primary}, ${theme.accent})`;
  const fade = rise(frame, 0, 14, 0);
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: fade.opacity }}>
      <Badge dark={dark} style={{ left: 40 }}>
        <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 20, color: ink }}>{chrome.roomTitle}</span>
        <span style={{ fontFamily: INTER, fontWeight: 500, fontSize: 20, color: muted }}>&middot;&nbsp; {chrome.count || 2} in call</span>
      </Badge>
      <Badge dark={dark} style={{ left: width / 2, translate: '-50% 0' }}>
        <span style={{ fontFamily: INTER, fontWeight: 600, fontSize: 20, color: ink }}>Connected</span>
      </Badge>

      {/* presenter camera tile */}
      <div style={{ position: 'absolute', left: 40, top: height - 280, width: 384, height: 240, borderRadius: 28, background: diag('#cfd5e3', '#9aa4bb'), boxShadow: '0 18px 44px rgba(18, 20, 41, 0.18)', overflow: 'hidden' }}>
        <User size={150} color="#ffffff" strokeWidth={2} style={{ position: 'absolute', left: 117, top: 56, opacity: 0.55 }} />
        <div style={{ position: 'absolute', left: 14, top: 14, height: 37, display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px 0 14px', borderRadius: 999, background: grad }}>
          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#ffffff' }} />
          <span style={{ fontFamily: INTER, fontWeight: 700, fontSize: 16, color: '#ffffff' }}>Presenting</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 3, height: 18 }}>
            {SPECTRUM.map((h, i) => <span key={i} style={{ width: 4, height: h, borderRadius: 2, background: '#ffffff' }} />)}
          </span>
        </div>
        <div style={{ position: 'absolute', left: 14, top: 192, height: 32, display: 'flex', alignItems: 'center', padding: '0 14px', borderRadius: 999, background: 'rgba(18, 20, 42, 0.55)', fontFamily: INTER, fontWeight: 600, fontSize: 15, color: '#ffffff' }}>{chrome.presenterName || 'You'}</div>
      </div>

      {/* guests sit in the bottom-right corner */}
      <div style={{ position: 'absolute', left: width - 260, top: height - 176, width: 220, height: 136, borderRadius: 24, background: diag('#ecfdf5', '#ccfbf1'), boxShadow: '0 14px 36px rgba(18, 20, 41, 0.14)' }}>
        <div style={{ position: 'absolute', left: 80, top: 24, width: 60, height: 60, borderRadius: '50%', background: '#bfeedd', display: 'grid', placeItems: 'center', fontFamily: INTER, fontWeight: 600, fontSize: 20, color: '#065f46' }}>{chrome.guestInitials || initials(chrome.guestName)}</div>
        <div style={{ position: 'absolute', left: 10, top: 100, height: 25, display: 'flex', alignItems: 'center', padding: '0 10px', borderRadius: 999, background: 'rgba(18, 20, 42, 0.55)', fontFamily: INTER, fontWeight: 600, fontSize: 12, color: '#ffffff' }}>{chrome.guestName || 'Guest'}</div>
      </div>

      {/* dock */}
      <div style={{ position: 'absolute', left: width / 2, translate: '-50% 0', top: height - 108, height: 68, display: 'flex', alignItems: 'center', gap: 8, padding: 8, borderRadius: 999, background: 'rgba(14, 15, 28, 0.92)', boxShadow: '0 14px 40px rgba(18, 20, 41, 0.30)' }}>
        {[Mic, Video, MonitorUp, 'sep', Presentation, Sparkles, 'sep', PhoneOff].map((C, i) => (C === 'sep'
          ? <span key={i} style={{ width: 1, height: 26, background: 'rgba(255, 255, 255, 0.14)' }} />
          : (
            <span key={i} style={{ width: 52, height: 52, borderRadius: '50%', display: 'grid', placeItems: 'center', background: C === Presentation ? grad : C === PhoneOff ? '#f43f5e' : 'rgba(255, 255, 255, 0.08)' }}>
              <C size={22} color="#eef0ff" strokeWidth={2} />
            </span>
          )))}
      </div>
    </div>
  );
}
