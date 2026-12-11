// Wraps a Bell API handler as a Vercel Function: POST only, JSON in and out,
// same handlers and limits as the local dev API (server/dev-api.mjs).
import { bellConfig } from './bell-token-core.mjs';

const cfg = bellConfig();

export function route(handle) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') { res.status(404).json({ error: 'Not found' }); return; }
    try {
      let body = req.body;
      if (typeof body === 'string') body = JSON.parse(body || '{}');
      const [status, out, extra] = await handle(body || {}, req.headers, cfg);
      for (const [k, v] of Object.entries(extra || {})) res.setHeader(k, v);
      res.status(status).json(out);
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: 'Something went wrong. Try again.' });
    }
  };
}
