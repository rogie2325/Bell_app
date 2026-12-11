// Checks a Nango key, and saves it in Vercel only if it works for Bell Live. Run it
// yourself, in your own Terminal; the key is never shown or saved to a file:
//   node scripts/nango-key.mjs
import { spawnSync } from 'node:child_process';
import readline from 'node:readline';

const USED = { 'google-calendar': 'Google Calendar', outlook: 'Outlook', hubspot: 'HubSpot', salesforce: 'Salesforce', fireflies: 'Fireflies', fathom: 'Fathom', granola: 'Granola' };

const ask = (question, hidden) => new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  if (hidden) rl._writeToOutput = () => {};
});

const key = await ask('Paste the Nango key (nothing will show), then press Return: ', true);
const get = async (path) => {
  const res = await fetch(`https://api.nango.dev${path}`, { headers: { Authorization: `Bearer ${key}` } });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const stop = (why) => { console.error(`\n${why}\nNothing was changed.`); process.exit(1); };

if (!key || /[^\x21-\x7e]/.test(key)) stop('That does not look like a key. Copy it again, with no spaces around it.');
const connections = await get('/connections?tags[end_user_id]=check');
const code = connections.body.error?.code;
if (code === 'missing_environment') stop('This is an ACCOUNT key, which Bell cannot use. Copy the one under Environment Settings > API Keys.');
if (connections.status === 401) stop('Nango does not know this key. Copy it again.');
if (connections.status === 403) stop('This key is not allowed to list connections. Use the one called "Default - Full access".');
if (connections.status !== 200) stop(`Nango answered ${connections.status} ${code || ''}.`);
const integrations = await get('/integrations');
if (integrations.status !== 200) stop('This key cannot see your integrations. Use the one called "Default - Full access".');

const here = new Set((integrations.body.data || []).map((i) => i.provider));
const list = (yes) => Object.keys(USED).filter((id) => here.has(id) === yes).map((id) => USED[id]).join(', ') || 'none';
console.log(`\nThis key works.\n  Set up here:     ${list(true)}\n  Not set up here: ${list(false)}`);
if ((await ask('\nUse this key on the live site? Type yes: ')).toLowerCase() !== 'yes') { console.log('Stopped. Nothing was changed.'); process.exit(0); }
const saved = spawnSync('npx', ['vercel', 'env', 'add', 'NANGO_SECRET_KEY', 'production', '--force'], { input: key, stdio: ['pipe', 'ignore', 'pipe'] });
if (saved.status !== 0) stop('Vercel did not accept it. Run "npx vercel login", then run this again.');
console.log('Saved. Tell Claude "Nango is ready" so the site can be republished with it.');
