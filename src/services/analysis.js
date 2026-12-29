const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  return values.slice(1).reduce((prev, value) => prev + k * (value - prev), values[0]);
}
function rsi(values, period = 14) {
  if (values.length <= period) return null;
  let gains = 0, losses = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    if (diff > 0) gains += diff; else losses -= diff;
  }
  if (losses === 0) return 100;
  const rs = gains / Math.max(losses, 1e-12);
  return +(100 - 100 / (1 + rs)).toFixed(2);
}
export function analyzeMarket(candles, depth) {
  if (!Array.isArray(candles) || candles.length < 60) throw new Error('At least 60 candles are required for analysis');
  const closes = candles.map(c => Number(c.close));
  const last = closes.at(-1);
  const e9 = ema(closes.slice(-80), 9), e21 = ema(closes.slice(-100), 21), e50 = ema(closes.slice(-150), 50);
  const rsi14 = rsi(closes, 14);
  const recent = candles.slice(-14);
  const atr14 = mean(recent.map((c, i) => { const p = recent[i - 1] || c; return Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close)); }));
  const bids = depth.bids || [], asks = depth.asks || [];
  const bidVolume = bids.reduce((s, x) => s + Number(x[1]), 0), askVolume = asks.reduce((s, x) => s + Number(x[1]), 0);
  const imbalance = bidVolume + askVolume ? (bidVolume - askVolume) / (bidVolume + askVolume) : 0;
  let score = 0;
  if (e9 > e21) score++; if (e21 > e50) score++; if (last > e21) score++;
  if (rsi14 > 50 && rsi14 < 70) score++; if (rsi14 < 50 && rsi14 > 30) score--;
  if (imbalance > 0.1) score++; if (imbalance < -0.1) score--;
  return {
    engine: 'BOTGACH_RULE_BASED_V1',
    direction: score >= 3 ? 'LONG' : score <= -2 ? 'SHORT' : 'NEUTRAL',
    score, confidence: Math.round(Math.min(95, Math.abs(score) / 6 * 100)),
    indicators: { lastPrice: last, ema9: e9, ema21: e21, ema50: e50, rsi14, atr14: +atr14.toFixed(8), orderBookImbalance: +imbalance.toFixed(4) },
    orderBook: { bidVolume, askVolume },
    reasons: ['EMA trend alignment evaluated', 'RSI(14) momentum evaluated', 'Order-book imbalance evaluated'],
    warning: 'Rule-based analysis only. Not a guarantee or investment advice.'
  };
}
