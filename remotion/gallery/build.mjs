// Builds the template gallery into one self-contained HTML file for an artifact.
// Usage: node remotion/gallery/build.mjs <out.html>
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const out = path.resolve(process.argv[2] || 'bell-demo-templates.html');
const root = path.resolve('remotion/gallery');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bell-gallery-'));
await build({
  root, base: './', logLevel: 'warn', plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: { outDir: tmp, emptyOutDir: true, assetsInlineLimit: 1e9, cssCodeSplit: false, modulePreload: false, rollupOptions: { output: { inlineDynamicImports: true } } },
});
const assets = path.join(tmp, 'assets');
const js = fs.readdirSync(assets).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(assets, f), 'utf8')).join('\n');
const shell = fs.readFileSync(path.join(root, 'shell.html'), 'utf8');
// A replacer function: a plain string would expand "$&" patterns found in the bundle.
const app = `<div id="root"></div>\n<script type="module">${js.replace(/<\/script/gi, () => '<\\/script')}</script>`;
const page = shell.replace('<!--APP-->', () => app);
fs.writeFileSync(out, page);
console.log(`wrote ${out} (${(page.length / 1024).toFixed(0)} KB)`);
