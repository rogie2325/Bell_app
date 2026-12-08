// Fonts used by the templates. @remotion/google-fonts blocks rendering until
// each face is ready, so stills and the live player never flash a fallback.
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';
import { loadFont as loadSerif } from '@remotion/google-fonts/InstrumentSerif';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';
import { loadFont as loadTinos } from '@remotion/google-fonts/Tinos';
import { loadFont as loadRobotoMono } from '@remotion/google-fonts/RobotoMono';
import { loadFont as loadCondensed } from '@remotion/google-fonts/RobotoCondensed';
import { loadFont as loadPoppins } from '@remotion/google-fonts/Poppins';
import { loadFont as loadInterTight } from '@remotion/google-fonts/InterTight';

const inter = loadInter('normal', { weights: ['400', '500', '600', '700', '800'], subsets: ['latin', 'latin-ext'] });
const serif = loadSerif('normal', { weights: ['400'], subsets: ['latin', 'latin-ext'] });
const serifItalic = loadSerif('italic', { weights: ['400'], subsets: ['latin', 'latin-ext'] });
const mono = loadMono('normal', { weights: ['400', '500', '700'], subsets: ['latin', 'latin-ext'] });
// Template faces: Tinos stands in for Times New Roman (same metrics) in Decode,
// Inter Tight for Whyte in the product review.
const sub = { subsets: ['latin', 'latin-ext'] };
const tinos = loadTinos('normal', { weights: ['400'], ...sub });
const tinosItalic = loadTinos('italic', { weights: ['400'], ...sub });
const robotoMono = loadRobotoMono('normal', { weights: ['500'], ...sub });
const condensed = loadCondensed('normal', { weights: ['400', '700'], ...sub });
const poppins = loadPoppins('normal', { weights: ['400', '700'], ...sub });
const interTight = loadInterTight('normal', { weights: ['400', '500'], ...sub });

export const INTER = inter.fontFamily;
export const SERIF = serif.fontFamily;
export const MONO = mono.fontFamily;
export const TIMES = tinos.fontFamily;
export const ROBOTO_MONO = robotoMono.fontFamily;
export const CONDENSED = condensed.fontFamily;
export const POPPINS = poppins.fontFamily;
export const GROTESK = interTight.fontFamily;

// Resolves once every face is usable, so text can be measured with real metrics.
let loaded = false;
export const fontsLoaded = Promise.all([inter.waitUntilDone(), serif.waitUntilDone(), serifItalic.waitUntilDone(), mono.waitUntilDone(),
  ...[tinos, tinosItalic, robotoMono, condensed, poppins, interTight].map((f) => f.waitUntilDone())])
  .catch(() => {})
  .then(() => { loaded = true; });
export const fontsAreLoaded = () => loaded;
