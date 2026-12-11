// Checks a Resend key, saves it in Vercel only if it can send for bell-live.app, and
// republishes the site. Run it yourself, in your own Terminal; the key is never
// shown or saved to a file:
//   node scripts/resend-key.mjs
import { spawnSync } from 'node:child_process';
import readline from 'node:readline';

const DOMAIN = 'bell-live.app';
const ask = (question, hidden) => new Promise((resolve) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  if (hidden) rl._writeToOutput = () => {};
});
const stop = (why) => { console.error(`\n${why}\nNothing was changed.`); process.exit(1); };

const key = await ask('Paste the Resend key (nothing will show), then press Return: ', true);
if (!/^re_[\x21-\x7e]{10,}$/.test(key)) stop('That is not a Resend key. It starts with re_.');
const res = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${key}` } });
const body = await res.json().catch(() => ({}));
if (body.name === 'restricted_api_key') console.log('\nThis key works and can only send email, which is all Bell needs.');
else if (!res.ok) stop(`Resend did not accept this key (${body.message || res.status}).`);
else {
  const domain = (body.data || []).find((d) => d.name === DOMAIN);
  if (domain?.status !== 'verified') stop(`${DOMAIN} is ${domain ? domain.status : 'not set up'} in this Resend account, so it can't send yet.`);
  console.log(`\nThis key works, and ${DOMAIN} is ready to send.`);
}
if ((await ask('Use this key on the live site? Type yes: ')).toLowerCase() !== 'yes') { console.log('Stopped. Nothing was changed.'); process.exit(0); }
if (spawnSync('npx', ['vercel', 'env', 'add', 'RESEND_API_KEY', 'production', '--force'], { input: key, stdio: ['pipe', 'ignore', 'pipe'] }).status !== 0) stop('Vercel did not accept it. Run "npx vercel login", then run this again.');
console.log('Saved. Republishing the site, which takes about a minute...');
const again = spawnSync('npx', ['vercel', 'redeploy', DOMAIN, '--target', 'production'], { stdio: 'ignore' });
console.log(again.status === 0 ? 'Done. Emailing guest links works now.' : 'The key is saved, but the site could not be republished. Tell Claude "Resend is ready".');
