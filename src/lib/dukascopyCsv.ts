// Converts a dukascopy-node CSV export into the format scripts/backtest.ts reads:
//   datetime;open;high;low;close      (UTC, "YYYY-MM-DD HH:MM:SS", semicolon-separated)
//
// dukascopy-node writes:  timestamp,open,high,low,close,volume   (timestamp = ms since epoch, UTC)
// An ISO or "YYYY-MM-DD HH:MM:SS" first column is accepted too (treated as UTC).

export type ConvertResult = { csv: string; bars: number; first: string; last: string; skipped: number };

const pad = (n: number) => String(n).padStart(2, '0');

function fmt(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

function parseTime(raw: string): number {
  const t = raw.trim();
  if (/^\d{10,}$/.test(t)) return t.length >= 13 ? Number(t) : Number(t) * 1000; // ms, or seconds
  const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(t) ? t : `${t.replace(' ', 'T')}Z`;
  return Date.parse(iso);
}

export function dukascopyCsvToLoaderCsv(text: string): ConvertResult {
  const rows = new Map<number, [number, number, number, number]>();
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cols = line.split(/[;,]/);
    if (cols.length < 5) { skipped++; continue; }
    const time = parseTime(cols[0]);
    const [o, h, l, c] = cols.slice(1, 5).map(Number);
    if (!Number.isFinite(time) || [o, h, l, c].some((v) => !Number.isFinite(v))) { skipped++; continue; } // header etc.
    rows.set(time, [o, h, l, c]); // last one wins on duplicates
  }
  const times = [...rows.keys()].sort((a, b) => a - b);
  const body = times.map((t) => `${fmt(t)};${rows.get(t)!.join(';')}`);
  return {
    csv: ['datetime;open;high;low;close', ...body].join('\n') + '\n',
    bars: times.length,
    first: times.length ? fmt(times[0]) : '',
    last: times.length ? fmt(times[times.length - 1]) : '',
    skipped,
  };
}
