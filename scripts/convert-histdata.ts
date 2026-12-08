// Usage: npx tsx scripts/convert-histdata.ts <output.csv> <DAT_ASCII_GBPAUD_M1_2025.csv> [more files...]
// Input must be HistData "Generic ASCII" 1-minute files (NOT the Excel/XLSX version).
import { readFileSync, writeFileSync } from 'node:fs';
import { histdataToLoaderCsv } from '../src/lib/histdataCsv';

const [output, ...inputs] = process.argv.slice(2);
if (!output || inputs.length === 0) {
  console.error('Usage: npx tsx scripts/convert-histdata.ts <output.csv> <input1.csv> [input2.csv ...]');
  process.exit(1);
}
const r = histdataToLoaderCsv(inputs.map((f) => readFileSync(f, 'utf8')));
if (r.bars === 0) {
  console.error('No candles found. Use the Generic ASCII 1-minute file (rows like 20250102 170000;1.97;1.97;1.97;1.97;0).');
  process.exit(1);
}
writeFileSync(output, r.csv);
console.log(`${r.bars} x 30m candles, ${r.first} to ${r.last} UTC -> ${output} (${r.skipped} lines skipped)`);
console.log(`Next: npx tsx scripts/backtest.ts ${output}`);
