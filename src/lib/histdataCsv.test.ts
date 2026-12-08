// Run with: npx tsx --test src/lib/histdataCsv.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { histdataToLoaderCsv } from './histdataCsv';

describe('histdataToLoaderCsv', () => {
  const rows = [
    '20250102 170000;1.0;1.2;0.9;1.1;0',
    '20250102 170100;1.1;1.5;1.0;1.4;0',
    '20250102 172900;1.4;1.4;0.8;0.85;0',
    '20250102 173000;0.85;0.9;0.8;0.88;0',
  ].join('\n');

  it('shifts EST to UTC (+5h) and aggregates minutes into 30m OHLC', () => {
    const r = histdataToLoaderCsv([rows]);
    assert.equal(r.bars, 2);
    const lines = r.csv.trim().split('\n');
    assert.equal(lines[1], '2025-01-02 22:00:00;1;1.5;0.8;0.85'); // 17:00 EST = 22:00 UTC
    assert.equal(lines[2], '2025-01-02 22:30:00;0.85;0.9;0.8;0.88');
  });
  it('merges overlapping files and ignores junk/headers', () => {
    const r = histdataToLoaderCsv([rows, rows + '\njunk line\n']);
    assert.equal(r.bars, 2);
    assert.equal(r.skipped, 1);
  });
  it('returns 0 bars for the wrong format', () => {
    assert.equal(histdataToLoaderCsv(['hello']).bars, 0);
  });
});
