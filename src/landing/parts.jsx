// Small UI pieces shown on the landing, drawn from the app's real icons and wording.
import React from 'react';
import { CalendarCheck, Check, FileText, Mail, MessageSquare, MonitorPlay, Radio, Sparkles, Users } from 'lucide-react';
import { siGmail, siHubspot, siTelegram, siWhatsapp } from './brands';

const Brand = ({ icon }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d={icon.path} fill={`#${icon.hex}`} /></svg>
);

// Same marks and markup as the studio's CrmLogo (src/demo/CrmLogo.jsx, crmProviders.js):
// HubSpot from simple-icons, Salesforce as the brand-colour monogram the app uses.
const CRM = [
  { id: 'hubspot', name: 'HubSpot', icon: siHubspot, color: '#FF7A59' },
  { id: 'salesforce', name: 'Salesforce', mono: 'S', color: '#00A1E0' },
];
function CrmLogo({ provider, size = 22 }) {
  return (
    <span className="bd-crm-logo" style={{ width: size, height: size }} title={provider.name} aria-hidden="true">
      {provider.icon ? (
        <svg viewBox="0 0 24 24" width={size * 0.56} height={size * 0.56} aria-hidden="true"><path d={provider.icon.path} fill={provider.color} /></svg>
      ) : (
        <span className="bd-crm-mono" style={{ color: provider.color, fontSize: size * 0.46 }}>{provider.mono}</span>
      )}
    </span>
  );
}

export function BuildCard() {
  return (
    <div className="ui-stack">
      <div className="ui-row">
        <span className="ui-pill ui-pill--accent"><Sparkles size={16} aria-hidden="true" /> Fill with AI</span>
        <span className="ui-pill">
          <span className="ui-crm">{CRM.map((p) => <CrmLogo key={p.id} provider={p} size={22} />)}</span>
          HubSpot or Salesforce
        </span>
      </div>
      <div className="ui-row">
        {['PDF', 'PowerPoint', 'Word', 'Excel'].map((t) => (
          <span key={t} className="ui-pill ui-pill--sm"><FileText size={14} aria-hidden="true" /> {t}</span>
        ))}
      </div>
    </div>
  );
}

const SHARE = [
  { name: 'Messages', icon: <MessageSquare size={16} aria-hidden="true" />, tone: 'sms' },
  { name: 'WhatsApp', icon: <Brand icon={siWhatsapp} /> },
  { name: 'Email', icon: <Mail size={16} aria-hidden="true" /> },
  { name: 'Gmail', icon: <Brand icon={siGmail} /> },
  { name: 'Telegram', icon: <Brand icon={siTelegram} /> },
  { name: 'Teams', icon: <Users size={16} aria-hidden="true" />, tone: 'teams' },
];

export function LiveCard() {
  return (
    <div className="ui-stack">
      <div className="ui-row">
        <span className="ui-pill ui-pill--live"><span className="ui-pulse" aria-hidden="true" /><Radio size={16} aria-hidden="true" /> You are now live</span>
      </div>
      <div className="ui-row">
        {SHARE.map((s) => (
          <span key={s.name} className={`ui-pill ui-pill--sm${s.tone ? ` tone-${s.tone}` : ''}`}>{s.icon} {s.name}</span>
        ))}
      </div>
    </div>
  );
}

export function RenderedCard() {
  return (
    <div className="ui-row">
      <span className="ui-pill"><MonitorPlay size={16} aria-hidden="true" /> Rendered live on every screen</span>
    </div>
  );
}

const PLANS = ['Pilot', 'Growth', 'Scale'];

export function VoteCard({ voted }) {
  const counts = [0, voted ? 1 : 0, 0];
  return (
    <div className="ui-stack">
      <div className="ui-row">
        <span className={`ui-pill ui-toast${voted ? ' is-on' : ''}`}><Check size={16} aria-hidden="true" /> Dana voted for Growth</span>
      </div>
      <div className="ui-tally">
        {PLANS.map((p, i) => (
          <div key={p} className="ui-tally-row">
            <span className="ui-tally-name">{p}</span>
            <span className="ui-tally-track"><span className="ui-tally-fill" style={{ transform: `scaleX(${counts[i] ? 1 : 0.04})` }} /></span>
            <span className="ui-tally-n">{counts[i]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BookCard({ booked, label }) {
  return (
    <div className="ui-row">
      <span className={`ui-pill ui-toast${booked ? ' is-on' : ''}`}><CalendarCheck size={16} aria-hidden="true" /> Dana booked {label}</span>
    </div>
  );
}
