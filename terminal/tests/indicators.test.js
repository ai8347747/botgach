import test from 'node:test';
import assert from 'node:assert/strict';
import { ema, sma, rsi, atr, vwap } from '../src/indicators.js';

test('SMA waits for warm-up period and calculates rolling mean', () => {
  assert.deepEqual(sma([1, 2, 3, 4], 3), [null, null, 2, 3]);
});
test('EMA returns deterministic series', () => {
  const out = ema([1, 2, 3, 4], 3);
  assert.equal(out.length, 4);
  assert.ok(out[3] > out[0]);
});
test('RSI returns 100 for a strictly rising series', () => {
  const out = rsi(Array.from({ length: 20 }, (_, i) => i + 1), 14);
  assert.equal(out.at(-1), 100);
});
test('ATR uses true range and returns null during warmup', () => {
  const candles = Array.from({ length: 16 }, (_, i) => ({ high: i + 3, low: i + 1, close: i + 2 }));
  const out = atr(candles, 14);
  assert.equal(out.length, 16);
  assert.equal(out[12], null);
  assert.ok(out[13] > 0);
});
test('VWAP is cumulative and finite for positive volume', () => {
  const candles = [{ high: 12, low: 8, close: 10, volume: 2 }, { high: 14, low: 10, close: 12, volume: 2 }];
  const out = vwap(candles);
  assert.ok(out.every(Number.isFinite));
  assert.equal(out.length, 2);
});
