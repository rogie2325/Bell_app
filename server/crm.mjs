// CRM access for the Bell Live prep studio through Nango.
// Each Bell member connects their own CRM in Nango's Connect UI. The connect
// session is tagged with the member's id on the server, so a member can only
// ever list and read their own connections.
import { bearer, memberFromJwt } from './bell-token-core.mjs';
import { nangoFor, nangoReady } from './nango.mjs';

const crm = nangoFor('CRM', ['hubspot', 'salesforce']);
const { proxy } = crm;

// ---------- provider adapters ----------

const name = (first, last) => [first, last].filter(Boolean).join(' ');

const hubspot = {
  async searchCompanies(conn, query) {
    const data = await proxy(conn, '/crm/v3/objects/companies/search', {
      method: 'POST', body: { query, properties: ['name', 'domain', 'industry'], limit: 6 },
    });
    return (data.results || []).map((r) => ({ id: r.id, name: r.properties.name || r.properties.domain || '(no name)', detail: [r.properties.industry, r.properties.domain].filter(Boolean).join(' · ') }));
  },
  async getCompany(conn, id) {
    if (!/^\d{1,20}$/.test(id)) throw Object.assign(new Error('That company could not be opened. Pick another one.'), { status: 400 });
    const co = (await proxy(conn, `/crm/v3/objects/companies/${id}?properties=name,domain,website,industry,description,numberofemployees,city,state`)).properties;
    return {
      company: co.name || '', industry: co.industry || '', website: co.website || co.domain || '',
      notes: [co.description, co.numberofemployees && `${co.numberofemployees} employees`, [co.city, co.state].filter(Boolean).join(', ')].filter(Boolean).join('. '),
    };
  },
  async search(conn, query) {
    const data = await proxy(conn, '/crm/v3/objects/contacts/search', {
      method: 'POST',
      body: {
        ...(query ? { query } : { sorts: [{ propertyName: 'lastmodifieddate', direction: 'DESCENDING' }] }),
        properties: ['firstname', 'lastname', 'jobtitle', 'company', 'email'],
        limit: 12,
      },
    });
    return (data.results || []).map((r) => {
      const p = r.properties;
      const person = name(p.firstname, p.lastname);
      return {
        id: r.id, name: person || p.email || p.company || 'Unnamed contact', unnamed: !person,
        title: p.jobtitle || '', company: person ? (p.company || '') : (p.email && p.company ? p.company : ''),
      };
    });
  },
  async get(conn, id) {
    if (!/^\d{1,20}$/.test(id)) throw Object.assign(new Error('That contact could not be opened. Pick another one.'), { status: 400 });
    const props = 'firstname,lastname,jobtitle,company,website,industry,lifecyclestage,hs_lead_status,message';
    const c = await proxy(conn, `/crm/v3/objects/contacts/${id}?properties=${props}&associations=companies`);
    const companyId = c.associations?.companies?.results?.[0]?.id;
    const co = companyId
      ? (await proxy(conn, `/crm/v3/objects/companies/${companyId}?properties=name,domain,website,industry,description,numberofemployees,city,state`)).properties
      : {};
    const p = c.properties;
    return {
      company: co.name || p.company || '', industry: co.industry || p.industry || '', contact: name(p.firstname, p.lastname),
      role: p.jobtitle || '', website: co.website || co.domain || p.website || '',
      notes: [co.description, co.numberofemployees && `${co.numberofemployees} employees`, [co.city, co.state].filter(Boolean).join(', '),
        p.lifecyclestage && `Lifecycle stage: ${p.lifecyclestage}`, p.hs_lead_status && `Lead status: ${p.hs_lead_status}`,
        p.message && `Their message: ${p.message}`].filter(Boolean).join('. '),
    };
  },
};

const SF_API = '/services/data/v59.0';
const soqlEscape = (s) => s.replace(/[\\'"%_]/g, '').slice(0, 80);
const soql = (conn, q) => proxy(conn, `${SF_API}/query?q=${encodeURIComponent(q)}`);

const salesforce = {
  async searchCompanies(conn, query) {
    const data = await soql(conn, `SELECT Id, Name, Industry, Website FROM Account WHERE Name LIKE '%${soqlEscape(query)}%' ORDER BY LastModifiedDate DESC LIMIT 6`);
    return (data.records || []).map((r) => ({ id: r.Id, name: r.Name || '(no name)', detail: [r.Industry, r.Website].filter(Boolean).join(' · ') }));
  },
  async getCompany(conn, id) {
    if (!/^[a-zA-Z0-9]{15,18}$/.test(id)) throw Object.assign(new Error('That company could not be opened. Pick another one.'), { status: 400 });
    const data = await soql(conn, `SELECT Name, Industry, Website, Description, NumberOfEmployees, BillingCity, BillingState FROM Account WHERE Id = '${id}' LIMIT 1`);
    const a = data.records?.[0];
    if (!a) throw Object.assign(new Error('Company not found'), { status: 404 });
    return {
      company: a.Name || '', industry: a.Industry || '', website: a.Website || '',
      notes: [a.Description, a.NumberOfEmployees && `${a.NumberOfEmployees} employees`, [a.BillingCity, a.BillingState].filter(Boolean).join(', ')].filter(Boolean).join('. '),
    };
  },
  async search(conn, query) {
    const where = query ? `WHERE Name LIKE '%${soqlEscape(query)}%' OR Account.Name LIKE '%${soqlEscape(query)}%'` : '';
    const data = await soql(conn, `SELECT Id, Name, Title, Account.Name FROM Contact ${where} ORDER BY LastModifiedDate DESC LIMIT 12`);
    return (data.records || []).map((r) => ({ id: r.Id, name: r.Name || '(no name)', title: r.Title || '', company: r.Account?.Name || '' }));
  },
  async get(conn, id) {
    if (!/^[a-zA-Z0-9]{15,18}$/.test(id)) throw Object.assign(new Error('That contact could not be opened. Pick another one.'), { status: 400 });
    const data = await soql(conn, `SELECT Name, Title, Description, Account.Name, Account.Industry, Account.Website, Account.Description, Account.NumberOfEmployees, Account.BillingCity, Account.BillingState FROM Contact WHERE Id = '${id}' LIMIT 1`);
    const r = data.records?.[0];
    if (!r) throw Object.assign(new Error('Contact not found'), { status: 404 });
    const a = r.Account || {};
    return {
      company: a.Name || '', industry: a.Industry || '', contact: r.Name || '', role: r.Title || '', website: a.Website || '',
      notes: [a.Description, a.NumberOfEmployees && `${a.NumberOfEmployees} employees`, [a.BillingCity, a.BillingState].filter(Boolean).join(', '), r.Description]
        .filter(Boolean).join('. '),
    };
  },
};

const ADAPTERS = { hubspot, salesforce };

// ---------- route ----------

export async function handleCrm(body, headers, cfg) {
  const member = await memberFromJwt(cfg, bearer(headers));
  if (!member?.profile?.age_confirmed_at) return [401, { error: 'Sign in required' }];
  const userId = member.user.id;

  if (!nangoReady()) {
    return body?.action === 'status'
      ? [200, { configured: false, connections: [] }]
      : [503, { error: "CRM import isn't set up yet. Type your prospect's details for now." }];
  }

  try {
    if (body?.action === 'status') return [200, { configured: true, connections: await crm.connections(userId), ...(body.detail ? { available: await crm.available() } : {}) }];

    if (body?.action === 'session') {
      const allowed = await crm.keys(typeof body.provider === 'string' ? body.provider : '');
      if (!allowed.length) return [409, { error: "CRM import isn't set up yet. Type your prospect's details for now." }];
      return [200, { token: await crm.session(member.user, allowed) }];
    }

    // everything below acts on this member's own connections
    const conns = await crm.connections(userId);

    if (body?.action === 'lookup') {
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 100) : '';
      if (query.length < 2 || !conns.length) return [200, { results: [] }];
      const perConn = await Promise.all(conns.map(async (c) => {
        const a = ADAPTERS[c.provider];
        const [cos, people] = await Promise.allSettled([a.searchCompanies(c, query), a.search(c, query)]);
        const tag = (kind) => (r) => ({ ...r, kind, provider: c.provider, connectionId: c.connectionId });
        return [
          ...(cos.status === 'fulfilled' ? cos.value.map(tag('company')) : []),
          ...(people.status === 'fulfilled' ? people.value.slice(0, 6).map((r) => tag('contact')({ id: r.id, name: r.name, detail: [r.title, r.company].filter(Boolean).join(' at ') })) : []),
        ];
      }));
      return [200, { results: perConn.flat() }];
    }

    // disconnecting needs the exact one; it never falls back to another CRM
    const conn = conns.find((c) => c.connectionId === body?.connectionId) || (body?.action === 'disconnect' ? null : conns[0]);
    if (!conn) return [409, { error: 'Connect a CRM first', code: 'not_connected' }];
    const adapter = ADAPTERS[conn.provider];

    if (body?.action === 'search') {
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 100) : '';
      return [200, { provider: conn.provider, results: await adapter.search(conn, query) }];
    }
    if (body?.action === 'get') {
      const id = String(body.id || '');
      const prospect = body.kind === 'company' ? await adapter.getCompany(conn, id) : await adapter.get(conn, id);
      return [200, { provider: conn.provider, prospect }];
    }
    if (body?.action === 'disconnect') {
      await crm.disconnect(conn);
      return [200, { ok: true }];
    }
    return [400, { error: 'Something went wrong. Try again.' }];
  } catch (error) {
    if (error.status) return [error.status, { error: error.message }];
    console.error('CRM error', error);
    return [502, { error: 'Could not reach your CRM. Try again in a minute.' }];
  }
}
