// Zoom App install: Zoom sends the presenter here after they approve Bell.
// Bell keeps no Zoom data, so it only trades the one-time code for a token,
// asks Zoom for a link that opens Bell in their Zoom client, and sends them
// there. If anything fails, they get a page that says how to open Bell.
// Env: ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET (from the Zoom app's App Credentials).
const REDIRECT = 'https://bell-live.app/api/zoom-install';

const page = (title, line) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} | Bell Live</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Inter,system-ui,sans-serif;background:#0b0c14;color:#fff;text-align:center}p{color:#c9cbe0;max-width:340px;margin:8px auto 0}</style></head>
<body><main><img src="/brand/bell-mark.svg" alt="" width="64" height="64"><h1>${title}</h1><p>${line}</p></main></body></html>`;

function send(res, status, html) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).send(html);
}

export default async function handler(req, res) {
  const code = new URL(req.url, 'https://bell-live.app').searchParams.get('code') || '';
  const id = (process.env.ZOOM_CLIENT_ID || '').trim();
  const secret = (process.env.ZOOM_CLIENT_SECRET || '').trim();
  const opened = page('Bell is installed', 'Open Bell from the Apps button in any Zoom meeting.');
  if (!id || !secret) { send(res, 500, page('Bell isn\'t set up yet', 'Bell\'s Zoom keys are missing on the server.')); return; }
  if (!/^[\w.-]{8,512}$/.test(code)) { send(res, 200, opened); return; }
  try {
    const tokenRes = await fetch('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
    });
    const token = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !token.access_token) {
      // Zoom's own error code only (like invalid_client), never the keys.
      const why = String(token.reason || token.error || tokenRes.status).replace(/[^\w .:-]/g, '').slice(0, 120);
      console.error('zoom-install token', tokenRes.status, why);
      send(res, 502, page('Bell isn\'t installed yet', `Zoom didn't finish the install (${why}). Try Add app again.`));
      return;
    }
    const linkRes = await fetch('https://api.zoom.us/v2/zoomapp/deeplink', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: JSON.stringify({ from: 'install' }) }),
    });
    const link = await linkRes.json().catch(() => ({}));
    if (linkRes.ok && typeof link.deeplink === 'string' && /^zoommtg:\/\//.test(link.deeplink)) {
      res.setHeader('Cache-Control', 'no-store');
      res.redirect(302, link.deeplink);
      return;
    }
    console.error('zoom-install deeplink', linkRes.status);
    send(res, 200, opened);
  } catch {
    send(res, 200, page('Bell is installed', 'Open Bell from the Apps button in any Zoom meeting. If it is not there, try installing again.'));
  }
}
