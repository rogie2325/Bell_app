import { Buffer } from 'node:buffer';
import { bellConfig } from '../server/bell-token-core.mjs';
import { handleStripeWebhook } from '../server/billing.mjs';

// Stripe signs the exact bytes it sends, so the body must be read untouched.
export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(404).end(); return; }
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const [status, out] = await handleStripeWebhook(Buffer.concat(chunks), req.headers['stripe-signature'], bellConfig());
    res.status(status).json(out);
  } catch (error) {
    console.error('Stripe webhook failed', error); // a 500 makes Stripe try again later
    res.status(500).json({ error: 'Try again' });
  }
}
