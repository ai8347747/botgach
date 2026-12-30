import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMarket } from '../src/services/analysis.js';

test('market analysis returns a safe neutral or directional result with confidence bounded', () => {
  const candles = Array.from({ length: 100 }, (_, i) => {
    const close = 100 + i * 0.25;
    return { open: close - 0.1, high: close + 0.5, low: close - 0.5, close, volume: 1000 };
  });
  const result = analyzeMarket(candles, { bids: [['124', '10']], asks: [['125', '1']] });
  assert.ok(['LONG', 'SHORT', 'NEUTRAL'].includes(result.direction));
  assert.ok(result.confidence >= 0 && result.confidence <= 95);
  assert.equal(result.indicators.lastPrice, 124.75);
});
