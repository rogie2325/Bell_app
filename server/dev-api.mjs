// Local stand-in for Bell's API, pointed at `livekit-server --dev`.
// Vite proxies /api to this server (port 3001).
import http from 'node:http';
import { bellConfig, handleInvite, handleToken, handleRoom } from './bell-token-core.mjs';
import { handleInvites } from './invites.mjs';
import { handleAssist, handleExtract, handleGenerate, handlePages, handlePlans } from './demo-ai.mjs';
import { handleCrm } from './crm.mjs';
import { handleCalendar } from './calendar.mjs';
import { handleRecordings } from './recordings.mjs';
import { handleSendLink } from './send-link.mjs';
import { handleTeam } from './team.mjs';
import { handleBilling, handleStripeWebhook } from './billing.mjs';
import { handleNotes } from './notetakers.mjs';
import { handleResearch } from './demo-research.mjs';
import { withAiLimit } from './ai-limit.mjs';
import { handleBrand } from './brand.mjs';

const PORT = Number(process.env.BELL_API_PORT || 3001);
const cfg = bellConfig();
if (!cfg.supabaseUrl) console.warn('No Supabase URL found. Run with --env-file=.env.local');

const routes = {
  '/api/token': { handle: handleToken, limit: 8 * 1024 },
  '/api/invite': { handle: handleInvite, limit: 8 * 1024 },
  '/api/invites': { handle: handleInvites, limit: 16 * 1024 },
  '/api/room': { handle: handleRoom, limit: 8 * 1024 },
  '/api/demo/generate': { handle: withAiLimit(handleGenerate, 10), limit: 30 * 1024 * 1024 }, // base64 uploads
  '/api/demo/extract': { handle: withAiLimit(handleExtract, 3), limit: 30 * 1024 * 1024 },
  '/api/demo/assist': { handle: withAiLimit(handleAssist, 1), limit: 256 * 1024 },
  '/api/demo/plans': { handle: withAiLimit(handlePlans, 3), limit: 128 * 1024 },
  '/api/notes': { handle: withAiLimit(handleNotes, 5, (b) => b?.action === 'use'), limit: 8 * 1024 },
  '/api/billing': { handle: handleBilling, limit: 8 * 1024 },
  '/api/team': { handle: handleTeam, limit: 16 * 1024 },
  '/api/recordings': { handle: handleRecordings, limit: 8 * 1024 },
  '/api/send-link': { handle: handleSendLink, limit: 8 * 1024 },
  '/api/calendar': { handle: handleCalendar, limit: 16 * 1024 },
  '/api/demo/pages': { handle: withAiLimit(handlePages, 10), limit: 16 * 1024 },
  '/api/crm': { handle: handleCrm, limit: 8 * 1024 },
  '/api/demo/research': { handle: withAiLimit(handleResearch, 30), limit: 16 * 1024 },
  '/api/demo/brand': { handle: handleBrand, limit: 8 * 1024 },
};

const readJson = (req, limit) => new Promise((resolve) => {
  const chunks = [];
  let size = 0;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > limit) {
      resolve({ tooLarge: true });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    try { resolve(JSON.parse(Buffer.concat(chunks).toString() || '{}')); } catch { resolve(null); }
  });
  req.on('error', () => resolve(null));
});

http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url === '/api/stripe-webhook') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const [code, out] = await handleStripeWebhook(Buffer.concat(chunks), req.headers['stripe-signature'], cfg).catch((e) => { console.error(e); return [500, {}]; });
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out));
    return;
  }
  let status = 404;
  let body = { error: 'Not found' };
  let extra = {};
  const route = req.method === 'POST' && routes[req.url];
  if (route) {
    try {
      const json = await readJson(req, route.limit);
      if (json?.tooLarge) [status, body] = [413, { error: 'That upload is too large' }];
      else [status, body, extra] = await route.handle(json, req.headers, cfg);
    } catch (error) {
      console.error(error);
      [status, body] = [500, { error: 'Something went wrong. Try again.' }];
    }
  }
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra });
  res.end(JSON.stringify(body));
}).listen(PORT, () => console.log(`Bell dev API on http://localhost:${PORT}`));
