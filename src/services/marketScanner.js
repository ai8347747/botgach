import { randomUUID } from 'node:crypto';
import { getExchangeInfo, getTicker, getKlines, getDepth } from './exchanges.js';
import { analyzeMarket } from './analysis.js';

const state = {
  running: false, startedAt: null, lastCycleAt: null, lastError: null,
  exchanges: ['binance', 'bybit'], symbols: [], cursor: 0, scanned: 0,
  cycles: 0, signals: [], failures: 0
};
let timer = null;
let busy = false;

const number = value => Number(value || 0);
const boundedInt = (value, fallback, min, max) => Math.min(max, Math.max(min, Number(value) || fallback));

function extractSymbols(exchange, info) {
  const rows = exchange === 'binance' ? (info.symbols || []) : (info.list || []);
  return rows
    .filter(row => {
      const status = String(row.status || '').toUpperCase();
      const quote = row.quoteAsset || row.quoteCoin;
      const symbol = row.symbol;
      return status === 'TRADING' && quote === 'USDT' && /^[A-Z0-9]{5,20}$/.test(symbol || '');
    })
    .map(row => row.symbol);
}

async function discover() {
  const results = await Promise.allSettled(state.exchanges.map(async exchange => {
    const info = await getExchangeInfo(exchange);
    return { exchange, symbols: extractSymbols(exchange, info) };
  }));
  const discovered = results.filter(x => x.status === 'fulfilled').flatMap(x => x.value.symbols.map(symbol => ({ exchange: x.value.exchange, symbol })));
  if (!discovered.length) throw new Error('No eligible USDT markets could be discovered');
  state.symbols = [...new Map(discovered.map(x => [x.exchange + ':' + x.symbol, x])).values()];
  return state.symbols.length;
}

async function scanOne(item, interval) {
  const [ticker, candles, depth] = await Promise.all([
    getTicker(item.exchange, item.symbol),
    getKlines(item.exchange, item.symbol, interval, 120),
    getDepth(item.exchange, item.symbol, 20)
  ]);
  const quoteVolume = number(ticker.quoteVolume || ticker.turnover);
  const minVolume = number(process.env.SCANNER_MIN_QUOTE_VOLUME_USDT || 100000);
  if (quoteVolume < minVolume) return { symbol: item.symbol, exchange: item.exchange, skipped: 'LOW_LIQUIDITY' };
  const analysis = analyzeMarket(candles, depth);
  const signal = analysis.direction === 'NEUTRAL' || analysis.confidence < number(process.env.SCANNER_MIN_CONFIDENCE || 75)
    ? null
    : {
        id: randomUUID(), symbol: item.symbol, exchange: item.exchange,
        direction: analysis.direction, timeframe: interval,
        entry: analysis.indicators.lastPrice,
        stopLoss: analysis.direction === 'LONG'
          ? analysis.indicators.lastPrice - analysis.indicators.atr14 * 1.5
          : analysis.indicators.lastPrice + analysis.indicators.atr14 * 1.5,
        takeProfits: analysis.direction === 'LONG'
          ? [1, 2, 3].map(r => analysis.indicators.lastPrice + analysis.indicators.atr14 * r)
          : [1, 2, 3].map(r => analysis.indicators.lastPrice - analysis.indicators.atr14 * r),
        confidence: analysis.confidence, score: analysis.score,
        indicators: analysis.indicators, quoteVolume,
        status: 'PAPER_SIGNAL', liveExecution: false, createdAt: new Date().toISOString()
      };
  if (signal) {
    const cooldown = number(process.env.SCANNER_SIGNAL_COOLDOWN_MS || 3600000);
    const prior = state.signals.find(x => x.exchange === signal.exchange && x.symbol === signal.symbol && x.direction === signal.direction && Date.now() - Date.parse(x.createdAt) < cooldown);
    if (!prior) {
      state.signals.unshift(signal);
      state.signals.length = Math.min(state.signals.length, 1000);
    }
  }
  return { symbol: item.symbol, exchange: item.exchange, direction: analysis.direction, confidence: analysis.confidence, signalCreated: Boolean(signal) };
}

async function cycle() {
  if (busy) return;
  busy = true;
  try {
    if (!state.symbols.length || state.cursor >= state.symbols.length) {
      await discover();
      state.cursor = 0;
    }
    const batchSize = boundedInt(process.env.SCANNER_BATCH_SIZE, 12, 1, 40);
    const interval = process.env.SCANNER_TIMEFRAME || '15m';
    const batch = state.symbols.slice(state.cursor, state.cursor + batchSize);
    state.cursor += batch.length;
    const concurrency = boundedInt(process.env.SCANNER_CONCURRENCY, 3, 1, 5);
    for (let i = 0; i < batch.length; i += concurrency) {
      const group = batch.slice(i, i + concurrency);
      const results = await Promise.allSettled(group.map(item => scanOne(item, interval)));
      state.failures += results.filter(x => x.status === 'rejected').length;
      state.scanned += results.length;
    }
    state.cycles += 1;
    state.lastCycleAt = new Date().toISOString();
    state.lastError = null;
  } catch (error) {
    state.lastError = error.message;
  } finally {
    busy = false;
  }
}

export function startMarketScanner() {
  if (timer) return;
  state.running = true;
  state.startedAt = new Date().toISOString();
  const interval = boundedInt(process.env.SCANNER_INTERVAL_MS, 60000, 15000, 3600000);
  cycle().catch(error => { state.lastError = error.message; });
  timer = setInterval(() => cycle().catch(error => { state.lastError = error.message; }), interval);
  timer.unref?.();
}
export function getScannerState() {
  return { ...state, symbols: state.symbols.length, pendingSymbols: Math.max(0, state.symbols.length - state.cursor), intervalMs: boundedInt(process.env.SCANNER_INTERVAL_MS, 60000, 15000, 3600000), batchSize: boundedInt(process.env.SCANNER_BATCH_SIZE, 12, 1, 40), timeframe: process.env.SCANNER_TIMEFRAME || '15m', minConfidence: number(process.env.SCANNER_MIN_CONFIDENCE || 75), liveExecution: false };
}
export function getScannerSignals() { return state.signals; }
export async function runScannerCycle() { await cycle(); return getScannerState(); }
