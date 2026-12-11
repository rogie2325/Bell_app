// Finds the separate things on a picture of a slide (headline, cards, photos,
// lines of text) so they can arrive one after another, and paints the slide
// without them. The design never changes: the pieces are cut from the picture
// itself and the animation ends on the untouched original (slides/PageSlide.jsx).
const W = 480; // working width; plenty to tell cards and lines apart
const MAX_PIECES = 14;

// Boxes [x0, y0, x1, y1] of everything that is not background. `limit` is how
// gentle a change of color must be to still count as background.
function boxesOf({ data, width: w, height: h }, limit) {
  const at = (i) => i * 4;
  const step = (a, b) => Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2]);
  // Background is whatever can be reached from the edges through gentle changes
  // of color, so gradients and glows count as background too.
  const bg = new Uint8Array(w * h);
  const stack = [];
  const reach = (i) => { if (!bg[i]) { bg[i] = 1; stack.push(i); } };
  // start from the edge color that fills most of the border, not from a photo that touches it
  const edge = [];
  for (let x = 0; x < w; x += 1) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y += 1) edge.push(y * w, y * w + w - 1);
  const bins = new Map();
  for (const i of edge) { const k = `${data[at(i)] >> 5},${data[at(i) + 1] >> 5},${data[at(i) + 2] >> 5}`; bins.set(k, [...(bins.get(k) || []), i]); }
  for (const list of bins.values()) if (list.length > edge.length * 0.12) list.forEach(reach);
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (n >= 0 && n < w * h && !bg[n] && step(at(i), at(n)) < limit) reach(n);
  }
  const on = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) on[i] = bg[i] ? 0 : 1;
  // close the gaps between letters and between the lines of one paragraph
  const close = (len, count, index, gap) => {
    for (let a = 0; a < count; a += 1) {
      let last = -1;
      for (let b = 0; b < len; b += 1) if (on[index(a, b)]) { if (last >= 0 && b - last > 1 && b - last <= gap) for (let c = last + 1; c < b; c += 1) on[index(a, c)] = 1; last = b; }
    }
  };
  close(w, h, (y, x) => y * w + x, Math.round(w * 0.009));
  close(h, w, (x, y) => y * w + x, Math.round(w * 0.013));

  const boxes = [];
  const seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s += 1) {
    if (!on[s] || seen[s]) continue;
    let [x0, y0, x1, y1, n] = [w, h, 0, 0, 0];
    stack.push(s); seen[s] = 1;
    while (stack.length) {
      const i = stack.pop(); const x = i % w; const y = (i - x) / w;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n += 1;
      for (const m of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (m >= 0 && m < w * h && on[m] && !seen[m]) { seen[m] = 1; stack.push(m); }
    }
    if (n > 5) boxes.push([x0, y0, x1 + 1, y1 + 1]);
  }
  return boxes;
}

// `img`: { data, width, height } RGBA. `pieces` are [x, y, w, h] in reading order, in
// thousandths of the slide (empty when there is nothing to separate); `erase` is what
// to paint over to leave the page without them.
export function findPieces(img) {
  const { width: w, height: h } = img;
  // the plain pass keeps neighbouring cards apart; the sensitive one sees pale cards
  // and soft shadows to their real edges, but can run neighbours together
  let boxes = boxesOf(img, 10);
  const fine = boxesOf(img, 7);

  const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  const tall = (b) => b[3] - b[1];
  const gapX = (a, b) => Math.max(a[0], b[0]) - Math.min(a[2], b[2]);
  const gapY = (a, b) => Math.max(a[1], b[1]) - Math.min(a[3], b[3]);
  const belong = (a, b) => {
    const [gx, gy] = [gapX(a, b), gapY(a, b)];
    if (gx < 0 && gy < 0) return true; // overlapping
    const line = Math.max(tall(a), tall(b));
    // words on one line
    if (line < h * 0.14 && gx <= line * 0.9 && -gy > Math.min(tall(a), tall(b)) * 0.5) return true;
    // the next line of the same text, lined up under it
    const short = Math.min(tall(a), tall(b));
    return short < h * 0.1 && line < h * 0.3 && gx < 0 && gy <= short * 0.75 && Math.abs(a[0] - b[0]) < w * 0.02;
  };
  const merge = (test) => { for (let again = true; again;) { again = false; outer: for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) if (test(boxes[i], boxes[j])) { boxes[i] = join(boxes[i], boxes[j]); boxes.splice(j, 1); again = true; break outer; } } };
  merge(belong);
  const holds = (a, b) => a[0] <= b[0] + 2 && a[1] <= b[1] + 2 && a[2] >= b[2] - 2 && a[3] >= b[3] - 2;
  for (const f of fine) {
    const own = boxes.filter((b) => holds(f, b));
    if (own.length === 1) boxes[boxes.indexOf(own[0])] = join(own[0], f);
    else if (!own.length && tall(f) > 6 && f[2] - f[0] > 6 && !boxes.some((b) => gapX(b, f) < 0 && gapY(b, f) < 0)) boxes.push(f);
  }
  merge((a, b) => gapX(a, b) < 0 && gapY(a, b) < 0);
  // too many to follow: bring the nearest neighbours together
  while (boxes.length > MAX_PIECES) {
    let best = [Infinity, 0, 1];
    for (let i = 0; i < boxes.length; i += 1) for (let j = i + 1; j < boxes.length; j += 1) { const d = Math.max(0, gapX(boxes[i], boxes[j])) + Math.max(0, gapY(boxes[i], boxes[j])) * 1.2; if (d < best[0]) best = [d, i, j]; }
    boxes[best[1]] = join(boxes[best[1]], boxes[best[2]]); boxes.splice(best[2], 1);
    merge((a, b) => gapX(a, b) < 0 && gapY(a, b) < 0);
  }
  // a logo at the top, the footer and the page number are part of the page, not of its story
  const trim = (b) => tall(b) < h * 0.075 && (b[3] < h * 0.105 || b[1] > h * 0.9);
  boxes = boxes.filter((b) => !trim(b));
  if (!boxes.length || boxes.some((b) => (b[2] - b[0]) * tall(b) > w * h * 0.72)) return { pieces: [], erase: [] };

  // rows from the top, left to right inside a row
  boxes.sort((a, b) => a[1] - b[1]);
  const rows = [];
  for (const b of boxes) { const row = rows.find((r) => Math.min(r.y1, b[3]) - Math.max(r.y0, b[1]) > Math.min(r.y1 - r.y0, tall(b)) * 0.5); if (row) { row.list.push(b); row.y0 = Math.min(row.y0, b[1]); row.y1 = Math.max(row.y1, b[3]); } else rows.push({ y0: b[1], y1: b[3], list: [b] }); }
  const pad = 3; // keeps soft edges and shadows with their piece
  const share = ([x0, y0, x1, y1]) => {
    const [l, t, r, b] = [Math.max(0, x0 - pad), Math.max(0, y0 - pad), Math.min(w, x1 + pad), Math.min(h, y1 + pad)];
    return [l / w, t / h, (r - l) / w, (b - t) / h].map((v) => Math.round(v * 1000));
  };
  const pieces = rows.flatMap((r) => r.list.sort((a, b) => a[0] - b[0])).map(share);
  return { pieces, erase: [...pieces, ...fine.filter((f) => !trim(f)).map(share)] };
}

// Paints over each piece by blending in from the colors around it.
export function erasePieces({ data, width: w, height: h }, pieces) {
  const inside = new Uint8Array(w * h);
  const m = Math.round(w * 0.008); // past soft edges and shadows, onto plain background
  const box = ([px, py, pw, ph]) => [Math.max(0, Math.floor((px / 1000) * w) - m), Math.max(0, Math.floor((py / 1000) * h) - m), Math.min(w - 1, Math.ceil(((px + pw) / 1000) * w) + m), Math.min(h - 1, Math.ceil(((py + ph) / 1000) * h) + m)];
  for (const p of pieces) { const [x0, y0, x1, y1] = box(p); for (let y = y0; y <= y1; y += 1) inside.fill(1, y * w + x0, y * w + x1 + 1); }
  // the first spot of plain background going outward, so a neighbouring piece never bleeds in
  const out = (x, y, dx, dy) => { let [a, b] = [x + dx, y + dy]; while (a >= 0 && b >= 0 && a < w && b < h) { const i = b * w + a; if (!inside[i]) return [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], Math.abs(a - x) + Math.abs(b - y)]; a += dx; b += dy; } return null; };
  for (const piece of pieces) {
    const [x0, y0, x1, y1] = box(piece);
    const left = []; const right = []; const top = []; const bottom = [];
    for (let y = y0; y <= y1; y += 1) { left.push(out(x0, y, -1, 0)); right.push(out(x1, y, 1, 0)); }
    for (let x = x0; x <= x1; x += 1) { top.push(out(x, y0, 0, -1)); bottom.push(out(x, y1, 0, 1)); }
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
      // nearer sides count for more
      const from = [[left[y - y0], x - x0], [right[y - y0], x1 - x], [top[x - x0], y - y0], [bottom[x - x0], y1 - y]].filter(([c]) => c);
      if (!from.length) continue;
      let sum = 0; const c = [0, 0, 0];
      for (const [color, d] of from) { const k = 1 / (d + color[3]) ** 2; sum += k; for (let i = 0; i < 3; i += 1) c[i] += color[i] * k; }
      const i = (y * w + x) * 4;
      for (let n = 0; n < 3; n += 1) data[i + n] = c[n] / sum;
    }
  }
}

// A picture of a slide -> { pieces, bare }: where the pieces are, and the slide
// without them as a file (null when there is nothing to separate).
export async function splitSlide(source) {
  const draw = (w) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = Math.round((w * source.height) / source.width);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return [canvas, ctx, ctx.getImageData(0, 0, canvas.width, canvas.height)];
  };
  const { pieces, erase } = findPieces(draw(W)[2]);
  if (!pieces.length) return { pieces, bare: null };
  const [canvas, ctx, image] = draw(Math.min(1280, source.width));
  erasePieces(image, erase);
  ctx.putImageData(image, 0, 0);
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.9); });
  return { pieces, bare: blob && new File([blob], 'bare.jpg', { type: 'image/jpeg' }) };
}
