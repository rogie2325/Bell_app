// How bar chart numbers read on the slide ("$1,699", "6.8%", "3x").
export const BAR_FORMATS = [
  { id: 'num', label: 'Plain number' },
  { id: 'usd', label: 'Dollars ($)' },
  { id: 'eur', label: 'Euros (€)' },
  { id: 'pct', label: 'Percent (%)' },
  { id: 'x', label: 'Times (3x)' },
  { id: 'hrs', label: 'Hours' },
  { id: 'days', label: 'Days' },
];
const nf = (v, digits) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(v);
export function formatBar(value, fmt) {
  const v = Number(value) || 0;
  switch (fmt) {
    case 'usd': return `$${nf(v, 2)}`;
    case 'eur': return `€${nf(v, 2)}`;
    case 'pct': return `${nf(v, 1)}%`;
    case 'x': return `${nf(v, 1)}x`;
    case 'hrs': return `${nf(v, 1)} h`;
    case 'days': return `${nf(v, 0)} days`;
    default: return nf(v, 2);
  }
}
// Reads the format back from what a bar shows ("$1,699" is dollars).
export function guessFormat(items = []) {
  const d = String(items.find((b) => b?.display)?.display || '').trim();
  if (d.startsWith('$')) return 'usd';
  if (d.startsWith('€')) return 'eur';
  if (d.endsWith('%')) return 'pct';
  if (/x$/i.test(d)) return 'x';
  if (/\bh(ours?)?$/i.test(d)) return 'hrs';
  if (/days?$/i.test(d)) return 'days';
  return 'num';
}

