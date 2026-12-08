// Run with: npx tsx --test src/lib/dukascopyCsv.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dukascopyCsvToLoaderCsv } from './dukascopyCsv';

describe('dukascopyCsvToLoaderCsv', () => {
  it('converts ms timestamps to UTC datetimes in the loader format', () => {
    const t = Date.UTC(2026, 10, 9, 14, 30);
    const r = dukascopyCsvToLoaderCsv(`timestamp,open,high,low,close,volume\n${t},1.97,1.971,1.969,1.9705,100\n`);
    assert.equal(r.bars, 1);
    assert.equal(r.csv, 'datetime;open;high;low;close\n2026-11-09 14:30:00;1.97;1.971;1.969;1.9705\n');
    assert.equal(r.skipped, 1); // the header
  });
  it('sorts, de-duplicates and skips junk', () => {
    const a = Date.UTC(2026, 0, 5, 0, 30);
    const b = Date.UTC(2026, 0, 5, 0, 0);
    const r = dukascopyCsvToLoaderCsv(`${a},2,2,2,2,0\n${b},1,1,1,1,0\n${a},3,3,3,3,0\nnot,a,row\n`);
    assert.equal(r.bars, 2);
    assert.equal(r.first, '2026-01-05 00:00:00');
    assert.equal(r.csv.trim().split('\n')[2], '2026-01-05 00:30:00;3;3;3;3');
  });
  it('accepts ISO and plain datetimes as UTC, and returns 0 bars for garbage', () => {
    assert.equal(dukascopyCsvToLoaderCsv('2026-01-05 00:30:00,1,1,1,1').first, '2026-01-05 00:30:00');
    assert.equal(dukascopyCsvToLoaderCsv('hello').bars, 0);
  });
});
