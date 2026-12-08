// Bundles once, then renders the settled final frame of each composition.
// Usage: [ENTRY=remotion/modes-index.jsx] node remotion/render-stills.mjs <outDir> [ids...] [--frame=N] [--logo=<https url>]
import path from 'node:path';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const args = process.argv.slice(2);
const outDir = path.resolve(args.find((a) => !a.startsWith('--')) || 'stills');
const frameArg = args.find((a) => a.startsWith('--frame='));
const frame = frameArg ? Number(frameArg.split('=')[1]) : 89;
const ids = args.filter((a) => !a.startsWith('--')).slice(1);
const browserExecutable = process.env.REMOTION_BROWSER;
fs.mkdirSync(outDir, { recursive: true });

// Bell's package.json is "type": "module"; Vite allows extensionless imports, so relax webpack's rule.
const webpackOverride = (config) => ({
  ...config,
  module: { ...config.module, rules: [...(config.module?.rules || []), { test: /\.m?jsx?$/, resolve: { fullySpecified: false } }] },
});
const entry = process.env.ENTRY || 'remotion/index.jsx';
const serveUrl = await bundle({ entryPoint: path.resolve(entry), onProgress: () => {}, webpackOverride });
const all = ids.length ? ids : ['A', 'B', 'C'].flatMap((s) => [1, 2, 3, 4, 5, 6, 7].map((n) => `${s}${n}`)).concat(['D5', 'D6', 'D3']);
// --logo=<https url> renders with that product logo in collab.sellerLogo
const logoArg = args.find((a) => a.startsWith('--logo='));
const logo = logoArg ? logoArg.slice('--logo='.length) : '';
for (const id of all) {
  let composition = await selectComposition({ serveUrl, id, browserExecutable });
  let inputProps;
  if (logo) {
    inputProps = { collab: { ...(composition.defaultProps?.collab || {}), sellerLogo: logo } };
    composition = await selectComposition({ serveUrl, id, browserExecutable, inputProps });
  }
  await renderStill({ composition, serveUrl, output: path.join(outDir, `${id}.png`), frame, browserExecutable, imageFormat: 'png', ...(inputProps ? { inputProps } : {}) });
  process.stdout.write(`${id} `);
}
console.log('\ndone');
