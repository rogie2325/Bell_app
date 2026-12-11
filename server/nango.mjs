// Calls to Nango, which holds each member's connections (CRM, calendar). A
// connect session is tagged with the member's id on the server, so a member can
// only ever list and use their own connections.
//
// Env: NANGO_SECRET_KEY (required), NANGO_HOST (optional, default https://api.nango.dev)
const HOST = () => (process.env.NANGO_HOST || 'https://api.nango.dev').replace(/\/$/, '');
const SECRET = () => process.env.NANGO_SECRET_KEY || '';
export const nangoReady = () => Boolean(SECRET());

// `what` names the service in messages people see ("CRM", "calendar").
export function nangoFor(what, supported) {
  async function call(path, { method = 'GET', body, connection } = {}) {
    const res = await fetch(`${HOST()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${SECRET()}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(connection ? { 'Connection-Id': connection.connectionId, 'Provider-Config-Key': connection.providerConfigKey } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return res.status === 204 || res.status === 202 ? {} : res.json();
    const text = await res.text().catch(() => '');
    const fail = (message, status) => Object.assign(new Error(message), { status, upstream: res.status });
    if (res.status === 401) throw fail(`Your ${what} connection has expired. Connect it again.`, 502);
    if (res.status === 429) throw fail(`Your ${what} is busy right now. Try again in a minute.`, 429);
    console.error(`Nango ${method} ${path.split('?')[0]} -> ${res.status}: ${text.slice(0, 300)}`);
    throw fail(`Your ${what} did not answer. Try again in a minute.`, 502);
  }
  const proxy = (connection, path, opts = {}) => call(`/proxy${path}`, { ...opts, connection });

  async function connections(userId) {
    const data = await call(`/connections?tags[end_user_id]=${encodeURIComponent(userId)}`);
    return (data.connections || [])
      .filter((c) => supported.includes(c.provider) && c.tags?.end_user_id === userId)
      .map((c) => ({ provider: c.provider, providerConfigKey: c.provider_config_key, connectionId: c.connection_id }));
  }
  // Only offer services that are set up in this Nango environment.
  async function offered() {
    const data = await call('/integrations');
    return (data.data || data.integrations || data.configs || []).filter((i) => supported.includes(i.provider));
  }
  // `only` narrows it to one service, so its sign-in opens directly.
  async function keys(only) {
    return (await offered()).filter((i) => !only || i.provider === only).map((i) => ({ provider: i.provider, id: i.unique_key || i.uniqueKey || i.id })).filter((o) => o.id);
  }
  const available = async () => [...new Set((await offered()).map((i) => i.provider))];
  async function session(user, allowed) {
    const data = await call('/connect/sessions', {
      method: 'POST',
      body: { tags: { end_user_id: user.id, ...(user.email ? { end_user_email: user.email } : {}) }, allowed_integrations: allowed.map((o) => o.id) },
    });
    return { token: data.data?.token, options: allowed };
  }
  const disconnect = (c) => call(`/connections/${encodeURIComponent(c.connectionId)}?provider_config_key=${encodeURIComponent(c.providerConfigKey)}`, { method: 'DELETE' });
  return { call, proxy, connections, keys, available, session, disconnect };
}
