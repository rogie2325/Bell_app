import { linkPage } from '../server/link-card.mjs';

export default function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.status(200).send(linkPage(req.url));
}
