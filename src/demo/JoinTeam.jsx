// Offers the team whose join link this person opened.
import React, { useEffect, useState } from 'react';
import { Loader2, UsersRound } from 'lucide-react';
import { postJson } from './api';
import { forgetJoinCode, joinCode } from './joinLink';

export default function JoinTeam({ onJoined }) {
  const [code] = useState(joinCode);
  const [offer, setOffer] = useState(null); // { team, member, elsewhere } | { error }
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!code) return undefined;
    let on = true;
    postJson('/api/team', { action: 'peek', code }).then((o) => {
      if (o.member) forgetJoinCode();
      if (on) setOffer(o);
    }).catch((e) => { forgetJoinCode(); if (on) setOffer({ error: e.message }); });
    return () => { on = false; };
  }, [code]);
  const close = () => { forgetJoinCode(); setOffer(null); };
  const join = async () => {
    setBusy(true);
    try { const t = await postJson('/api/team', { action: 'join', code }); forgetJoinCode(); setOffer(null); onJoined(t); } catch (e) { setOffer((o) => ({ ...o, error: e.message })); } finally { setBusy(false); }
  };
  if (!offer) return null;
  const stuck = offer.error || offer.member || offer.elsewhere;
  return (
    <div className="tm-banner" role="status">
      <UsersRound size={18} aria-hidden="true" />
      <span>{offer.error || (offer.member ? <>You are already in <strong>{offer.team}</strong>.</>
        : offer.elsewhere ? <>You are in another team. Leave it first to join <strong>{offer.team}</strong>.</>
          : <>You’re invited to join <strong>{offer.team}</strong>. Your presentations stay private until you share them.</>)}</span>
      <button type="button" className="bd-pill small" onClick={close} disabled={busy}>{stuck ? 'OK' : 'No thanks'}</button>
      {!stuck && <button type="button" className="bd-pill small primary" onClick={join} disabled={busy}>{busy && <Loader2 className="bd-spin" size={14} />} Join</button>}
    </div>
  );
}
