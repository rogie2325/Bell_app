// Profile > Connections: the calendar, CRMs and note takers linked to this
// account. Connecting and disconnecting happen right away, with no Save.
import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Loader2, NotebookPen } from 'lucide-react';
import { postJson } from './api';
import { calendarStatus } from './calendar';
import { openConnect } from './connect';
import { CRM_PROVIDERS } from './crmProviders';
import { CrmLogo } from './CrmLogo';

const PATHS = { calendar: '/api/calendar', crm: '/api/crm', notes: '/api/notes' };
const CALENDARS = { 'google-calendar': 'Google', outlook: 'Outlook' };
const NOTE_TAKERS = { fireflies: 'Fireflies', fathom: 'Fathom', granola: 'Granola' };
const either = (names) => names.join(' or ').replace(/ or (?=.* or )/g, ', ');
const namesOf = (map, ids = []) => either(Object.keys(map).filter((id) => ids.includes(id)).map((id) => map[id]));

export default function ConnectionsPanel({ onCalendar }) {
  const [st, setSt] = useState({}); // per service: undefined while loading, { error } if it could not be read
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async (service) => {
    const s = await postJson(PATHS[service], { action: 'status', detail: true }).catch((e) => ({ error: e.message }));
    setSt((all) => ({ ...all, [service]: s }));
  }, []);
  useEffect(() => { Object.keys(PATHS).forEach(load); }, [load]);

  const run = async (row, work) => {
    setBusy(row.id); setError('');
    try {
      if (await work() === false) return; // closed the sign-in without finishing
      await load(row.service);
      if (row.service === 'calendar') { await calendarStatus(true).catch(() => {}); onCalendar?.(); }
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  };
  const connect = (row) => run(row, () => openConnect(PATHS[row.service], row.provider));
  const disconnect = (row) => run(row, () => postJson(PATHS[row.service], { action: 'disconnect', connectionId: row.connectionId }));

  const { calendar, crm, notes } = st;
  const noteTaker = notes?.connections?.[0];
  const rows = [
    { id: 'calendar', service: 'calendar', name: 'Calendar', icon: <CalendarCheck size={17} />, on: calendar?.connected && calendar.name, ready: calendar?.available?.length > 0, about: `${namesOf(CALENDARS, calendar?.available)}, to schedule calls` },
    ...CRM_PROVIDERS.filter((p) => p.available).map((p) => {
      const c = crm?.connections?.find((x) => x.provider === p.id);
      return { id: p.id, service: 'crm', provider: p.id, name: p.name, icon: <CrmLogo provider={p} size={34} />, logo: true, on: c && 'Connected', connectionId: c?.connectionId, ready: crm?.available?.includes(p.id), about: 'Import prospects from your CRM' };
    }),
    { id: 'notes', service: 'notes', name: 'Meeting notes', icon: <NotebookPen size={17} />, on: noteTaker?.name, connectionId: noteTaker?.id, ready: notes?.available?.length > 0, about: `From ${namesOf(NOTE_TAKERS, notes?.available)}` },
  ];

  return (
    <>
      <ul className="bd-conns">
        {rows.map((row) => {
          const s = st[row.service];
          return (
            <li key={row.id} className="bd-conn">
              {row.logo ? row.icon : <span className="bd-conn-icon" aria-hidden="true">{row.icon}</span>}
              <div className="bd-conn-text">
                <strong>{row.name}</strong>
                <span className={row.on ? 'is-on' : ''} title={s?.error}>{!s ? 'Checking' : s.error ? 'Could not be checked' : row.on || (row.ready ? row.about : 'Not available yet')}</span>
              </div>
              {!s || busy === row.id ? <Loader2 className="bd-spin" size={16} aria-label="Working" />
                : s.error ? <button type="button" className="bd-pill small" onClick={() => { setSt((all) => ({ ...all, [row.service]: undefined })); load(row.service); }}>Try again</button>
                  : row.on ? <button type="button" className="bd-pill small" onClick={() => disconnect(row)} disabled={Boolean(busy)} aria-label={`Disconnect ${row.name}`}>Disconnect</button>
                    : row.ready && <button type="button" className="bd-pill small" onClick={() => connect(row)} disabled={Boolean(busy)} aria-label={`Connect ${row.name}`}>Connect</button>}
            </li>
          );
        })}
      </ul>
      {error && <p className="bd-error" role="alert">{error}</p>}
    </>
  );
}
