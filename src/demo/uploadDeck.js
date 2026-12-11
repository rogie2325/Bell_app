// Turns a finished PDF deck into a Bell Live presentation that looks exactly as
// designed: each page becomes a sharp picture on its own slide, and AI writes
// the private notes and voice phrases beside it.
import { splitSlide } from './slidePieces';
import { postJson, uploadMaterialFile, uploadSlidePhoto } from './api';

export const MAX_PAGES = 40;
export const MAX_BYTES = 20 * 1024 * 1024;
export const fileKind = (file) => (file?.name?.toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';

async function openPdf(file) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  try {
    return await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  } catch (e) {
    if (e?.name === 'PasswordException') throw new Error('That PDF has a password. Save a copy without one, then upload it.');
    throw new Error('That PDF could not be opened. Export it again and try once more.');
  }
}

async function pageImage(pdf, n) {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: 1920 / Math.max(base.width, base.height) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport, background: '#ffffff' }).promise;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  page.cleanup();
  // a small copy for the progress animation
  const small = document.createElement('canvas');
  const k = 360 / Math.max(canvas.width, canvas.height);
  small.width = Math.round(canvas.width * k);
  small.height = Math.round(canvas.height * k);
  small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
  if (!blob) throw new Error(`Slide ${n} could not be drawn`);
  const { pieces, bare } = await splitSlide(canvas);
  return { pieces, bare, file: new File([blob], `slide-${n}.png`, { type: 'image/png' }), ratio: Math.round((canvas.width / canvas.height) * 1000) / 1000, thumb: small.toDataURL('image/jpeg', 0.8) };
}

async function addPage(image, pieces, bare) {
  const [page, empty] = await Promise.all([uploadSlidePhoto(image), bare ? uploadSlidePhoto(bare) : null]);
  return { page, pieces, ...(empty ? { bare: empty } : {}) };
}

// Presentations uploaded before slides could move: works out one slide's pieces.
export async function addMotion(extra) {
  const res = await fetch(extra.page);
  if (!res.ok) throw new Error('That slide could not be loaded');
  const { pieces, bare } = await splitSlide(await createImageBitmap(await res.blob()));
  return { pieces, ...(bare ? { bare: await uploadSlidePhoto(bare) } : {}) };
}

// onStep({ step: 'slides' | 'notes', done, total, slide }) reports progress; `slide`
// is the one just added: { n, ratio, src }.
export async function deckFromPdf(file, onStep) {
  if (file.size > MAX_BYTES) throw new Error('That file is larger than 20 MB. Export a smaller PDF and try again.');
  const pdf = await openPdf(file);
  try {
    const total = pdf.numPages;
    if (total > MAX_PAGES) throw new Error(`That PDF has ${total} pages. Bell takes up to ${MAX_PAGES}, so split it or remove a few.`);
    const cues = [];
    onStep({ step: 'slides', done: 0, total });
    for (let n = 1; n <= total; n += 1) {
      const { file: image, ratio, thumb, pieces, bare } = await pageImage(pdf, n);
      cues.push({ id: `p${n}`, kind: 'title', variant: 'page', eyebrow: '', title: `Slide ${n}`, body: '', notes: '', keywords: [], extra: { ...(await addPage(image, pieces, bare)), ratio } });
      onStep({ step: 'slides', done: n, total, slide: { n, ratio, src: thumb } });
    }
    onStep({ step: 'notes', done: total, total });
    const title = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 120) || 'My presentation';
    // the slides stand on their own: if the notes fail, the deck is still ready
    try {
      const path = await uploadMaterialFile(file);
      const out = await postJson('/api/demo/pages', { material: { name: file.name, path }, count: total });
      return { title: out.title || title, brief: out.brief || '', cues: cues.map((c, i) => ({ ...c, title: out.pages[i]?.title || c.title, notes: out.pages[i]?.notes || '', keywords: out.pages[i]?.keywords || [] })), warning: '' };
    } catch (e) {
      return { title, brief: '', cues, warning: `Your slides are ready, but the notes could not be written. ${e.message}` };
    }
  } finally { pdf.loadingTask?.destroy?.(); }
}
