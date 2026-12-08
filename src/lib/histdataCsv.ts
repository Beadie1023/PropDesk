// Converts HistData.com "Generic ASCII" 1-minute bar files into 30-minute candles for scripts/backtest.ts.
//
// HistData Generic ASCII M1 rows look like:  20250102 170000;1.97231;1.97240;1.97220;1.97233;0
// Timestamps are Eastern Standard Time with NO daylight saving shift (UTC-5), per HistData's FAQ
// (as I recall it; confirm on their site). So UTC = file time + 5 hours, all year round.
// Output: datetime;open;high;low;close in UTC, the format scripts/backtest.ts reads.

import type { ConvertResult } from './dukascopyCsv';

const pad = (n: number) => String(n).padStart(2, '0');
function fmt(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

const ROW = /^(\d{4})(\d{2})(\d{2})[ T](\d{2})(\d{2})(\d{2})$/;

export function histdataToLoaderCsv(
  texts: string[],
  opts: { minutes?: number; utcOffsetHours?: number } = {},
): ConvertResult {
  const minutes = opts.minutes ?? 30;
  const offsetMs = (opts.utcOffsetHours ?? 5) * 3_600_000;
  const bucketMs = minutes * 60_000;

  // minute-level dedupe first (overlapping files), then aggregate
  const minuteBars = new Map<number, [number, number, number, number]>();
  let skipped = 0;
  for (const text of texts) {
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const cols = line.split(/[;,\t]/);
      const m = ROW.exec(cols[0]?.trim() ?? '');
      const [o, h, l, c] = cols.slice(1, 5).map(Number);
      if (!m || [o, h, l, c].some((v) => !Number.isFinite(v))) { skipped++; continue; }
      const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) + offsetMs;
      minuteBars.set(t, [o, h, l, c]);
    }
  }

  const times = [...minuteBars.keys()].sort((a, b) => a - b);
  const buckets = new Map<number, [number, number, number, number]>();
  for (const t of times) {
    const b = Math.floor(t / bucketMs) * bucketMs;
    const [o, h, l, c] = minuteBars.get(t)!;
    const cur = buckets.get(b);
    if (!cur) buckets.set(b, [o, h, l, c]);
    else {
      cur[1] = Math.max(cur[1], h);
      cur[2] = Math.min(cur[2], l);
      cur[3] = c;
    }
  }
  const keys = [...buckets.keys()].sort((a, b) => a - b);
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  const body = keys.map((k) => `${fmt(k)};${buckets.get(k)!.map(round).join(';')}`);
  return {
    csv: ['datetime;open;high;low;close', ...body].join('\n') + '\n',
    bars: keys.length,
    first: keys.length ? fmt(keys[0]) : '',
    last: keys.length ? fmt(keys[keys.length - 1]) : '',
    skipped,
  };
}
