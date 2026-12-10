import { linkImage } from '../server/link-card.mjs';

export default async function handler(req, res) {
  try {
    const png = await linkImage(req.url);
    if (!png) { res.redirect(302, '/og.png'); return; }
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, immutable');
    res.status(200).send(png);
  } catch (error) {
    console.error('Link image failed', error);
    res.redirect(302, '/og.png');
  }
}
