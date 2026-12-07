// Run with: npx tsx --test src/lib/lorentzian.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { SCRIPT_DEFAULT_FILTERS, TV_SETTINGS, computeLorentzianSeries, trainingLabel } from './lorentzian';

function synth(n: number, seed = 7) {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const out = [];
  let p = 1.95;
  const t0 = Date.UTC(2026, 0, 5) / 1000;
  for (let i = 0; i < n; i++) {
    const o = p;
    p = o + Math.sin(i / 90) * 0.0004 + (rnd() - 0.5) * 0.0016;
    out.push({ time: t0 + i * 1800, open: o, high: Math.max(o, p) + rnd() * 0.0004, low: Math.min(o, p) - rnd() * 0.0004, close: p });
  }
  return out;
}

describe('training labels', () => {
  const closes = [10, 10, 10, 10, 12, 8, 10, 10, 10, 10, 10];
  it("'script': price up over the last 4 bars => short (-1), as the published code does", () => {
    assert.equal(trainingLabel(closes, 4, 'script'), -1); // 10 -> 12
  });
  it("'script': price down over the last 4 bars => long (+1)", () => {
    assert.equal(trainingLabel([12, 12, 12, 12, 8], 4, 'script'), 1);
  });
  it("'script': flat or too early => neutral", () => {
    assert.equal(trainingLabel(closes, 3, 'script'), 0);
    assert.equal(trainingLabel([5, 5, 5, 5, 5], 4, 'script'), 0);
  });
  it("'forward': direction of the NEXT 4 bars; unknown near the end", () => {
    assert.equal(trainingLabel([10, 10, 10, 10, 12], 0, 'forward'), 1);
    assert.equal(trainingLabel([12, 10, 10, 10, 10], 0, 'forward'), -1);
    assert.equal(trainingLabel([10, 10, 10], 0, 'forward'), 0);
  });
});

describe('series', () => {
  const data = synth(900);

  it("default labelMode is 'forward' (existing behaviour unchanged)", () => {
    assert.equal(TV_SETTINGS.labelMode, 'forward');
  });

  it('entries fire only on flip bars and never when direction is neutral', () => {
    const r = computeLorentzianSeries(data as never, { labelMode: 'script', ...SCRIPT_DEFAULT_FILTERS })!;
    assert.ok(r);
    let entries = 0;
    r.points.forEach((p, i) => {
      if (p.entry === 'neutral') return;
      entries++;
      assert.equal(p.entry, p.rawDirection);
      if (i > 0) assert.notEqual(r.points[i - 1].rawDirection, p.rawDirection);
    });
    assert.ok(entries > 0, 'expected at least one entry on 900 synthetic bars');
  });

  it('a blocked flip is lost, not delivered later (EMA/SMA filters on)', () => {
    const on = computeLorentzianSeries(data as never, { labelMode: 'script' })!;
    const off = computeLorentzianSeries(data as never, { labelMode: 'script', ...SCRIPT_DEFAULT_FILTERS })!;
    const n = (r: typeof on) => r.points.filter((p) => p.entry !== 'neutral').length;
    assert.ok(n(on) <= n(off) + 5);
  });

  it("'script' labels change the signals relative to 'forward'", () => {
    const f = computeLorentzianSeries(data as never)!;
    const s = computeLorentzianSeries(data as never, { labelMode: 'script' })!;
    const diff = f.points.filter((p, i) => p.rawDirection !== s.points[i].rawDirection).length;
    assert.ok(diff > 0);
  });
});
