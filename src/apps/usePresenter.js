// Everything the presenter's side panel holds: who is signed in, their decks,
// the chosen deck and where they are in it, and the message for the stage.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBellAccount } from './account';
import { SAMPLE, fromRow } from './sampleDeck';
import { START } from './bus';

export function usePresenter({ previewFree } = {}) {
  const account = useBellAccount();
  const [decks, setDecks] = useState([]);
  const [deck, setDeck] = useState(SAMPLE);
  const [state, setState] = useState(START);
  const [deckError, setDeckError] = useState('');
  const [loadingDeck, setLoadingDeck] = useState(false);

  const uid = account.user?.id || null;
  useEffect(() => {
    setDeck(SAMPLE);
    setState(START);
    setDecks([]);
    setDeckError('');
    if (!uid) return;
    account.listDecks()
      .then((rows) => setDecks((rows || []).map((r) => ({ id: r.id, title: r.title || 'Untitled demo', shared: Boolean(r.team_id) && r.owner_id !== uid }))))
      .catch(() => setDeckError("Couldn't load your decks. Try again."));
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickDeck = useCallback(async (key) => {
    setDeckError('');
    if (key === SAMPLE.key) { setDeck(SAMPLE); setState((s) => ({ ...s, index: 0, mode: 'talk' })); return; }
    setLoadingDeck(true);
    try {
      const row = await account.getDeck(key);
      if (!row) throw new Error('missing');
      const next = fromRow(row);
      if (!next.publicDeck.cues.length) throw new Error('empty');
      setDeck(next);
      setState((s) => ({ ...s, index: 0, mode: 'talk' }));
    } catch (e) {
      setDeckError(e.message === 'empty' ? 'That deck has no slides yet.' : "Couldn't open that deck. Try again.");
    } finally {
      setLoadingDeck(false);
    }
  }, [account]);

  const free = uid ? !account.paid : previewFree !== false;
  const count = deck.publicDeck.cues.length;
  const message = useMemo(() => ({ deck: deck.publicDeck, state: { ...state, index: Math.min(state.index, count - 1), free } }), [deck, state, free, count]);
  return { account, decks, deck, pickDeck, loadingDeck, deckError, state, setState, free, count, message };
}
