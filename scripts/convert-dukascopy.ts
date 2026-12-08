// Usage: npx tsx scripts/convert-dukascopy.ts <dukascopy-node.csv> [output.csv]
import { readFileSync, writeFileSync } from 'node:fs';
import { dukascopyCsvToLoaderCsv } from '../src/lib/dukascopyCsv';

const [input, output = 'gbpaud-30m.csv'] = process.argv.slice(2);
if (!input) {
  console.error('Usage: npx tsx scripts/convert-dukascopy.ts <dukascopy-node.csv> [output.csv]');
  process.exit(1);
}
const r = dukascopyCsvToLoaderCsv(readFileSync(input, 'utf8'));
if (r.bars === 0) {
  console.error('No candles found. Is this a dukascopy-node CSV (timestamp,open,high,low,close,volume)?');
  process.exit(1);
}
writeFileSync(output, r.csv);
console.log(`${r.bars} candles, ${r.first} to ${r.last} UTC -> ${output} (${r.skipped} non-data lines skipped)`);
console.log(`Next: npx tsx scripts/backtest.ts ${output}`);
