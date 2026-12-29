export function ema(values, period) {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  let value = values[0];
  return values.map((v, i) => { value = i === 0 ? v : v * k + value * (1 - k); return value; });
}
export function sma(values, period) {
  return values.map((_, i) => i + 1 < period ? null : values.slice(i + 1 - period, i + 1).reduce((a, b) => a + b, 0) / period);
}
export function rsi(values, period = 14) {
  if (values.length <= period) return [];
  let gain = 0, loss = 0;
  for (let i = 1; i <= period; i++) { const d = values[i] - values[i - 1]; gain += Math.max(d, 0); loss += Math.max(-d, 0); }
  let avgGain = gain / period, avgLoss = loss / period;
  const out = Array(period).fill(null);
  out.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss));
  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
    out.push(avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss));
  }
  return out;
}
export function macd(values, fast = 12, slow = 26, signal = 9) {
  const f = ema(values, fast), s = ema(values, slow);
  const line = values.map((_, i) => f[i] == null || s[i] == null ? null : f[i] - s[i]);
  const valid = line.filter(v => v != null);
  const sig = ema(valid, signal);
  let j = 0;
  return { line, signal: line.map(v => v == null || sig[j] == null ? null : sig[j++]), histogram: [] };
}
export function atr(candles, period = 14) {
  const tr = candles.map((c, i) => {
    if (!i) return c.high - c.low;
    const p = candles[i - 1].close;
    return Math.max(c.high - c.low, Math.abs(c.high - p), Math.abs(c.low - p));
  });
  return sma(tr, period);
}
export function vwap(candles) {
  let pv = 0, vol = 0;
  return candles.map(c => { const typical = (c.high + c.low + c.close) / 3; pv += typical * c.volume; vol += c.volume; return vol ? pv / vol : typical; });
}
