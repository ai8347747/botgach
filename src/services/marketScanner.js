import { randomUUID } from 'node:crypto';
import { getExchangeInfo, getTicker, getKlines, getDepth } from './exchanges.js';
import { analyzeMarket } from './analysis.js';
import { dbQuery, getDatabaseState } from './database.js';

const state = {
  running: false, startedAt: null, lastCycleAt: null, lastError: null,
  exchanges: ['binance', 'bybit'], marketTypes: ['spot', 'linear'], symbols: [], cursor: 0, scanned: 0,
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
  const markets = state.exchanges.flatMap(exchange => state.marketTypes.map(marketType => ({ exchange, marketType })));
  const results = await Promise.allSettled(markets.map(async market => {
    const info = await getExchangeInfo(market.exchange, market.marketType);
    return { ...market, symbols: extractSymbols(market.exchange, info) };
  }));
  const discovered = results.filter(x => x.status === 'fulfilled').flatMap(x => x.value.symbols.map(symbol => ({ exchange: x.value.exchange, marketType: x.value.marketType, symbol })));
  if (!discovered.length) throw new Error('No eligible USDT markets could be discovered');
  state.symbols = [...new Map(discovered.map(x => [x.exchange + ':' + x.marketType + ':' + x.symbol, x])).values()];
  return state.symbols.length;
}

async function scanOne(item, interval) {
  const [ticker, candles, depth] = await Promise.all([
    getTicker(item.exchange, item.symbol, item.marketType),
    getKlines(item.exchange, item.symbol, interval, 120, item.marketType),
    getDepth(item.exchange, item.symbol, 20, item.marketType)
  ]);
  const quoteVolume = number(ticker.quoteVolume || ticker.turnover);
  const minVolume = number(process.env.SCANNER_MIN_QUOTE_VOLUME_USDT || 100000);
  if (quoteVolume < minVolume) return { symbol: item.symbol, exchange: item.exchange, skipped: 'LOW_LIQUIDITY' };
  const analysis = analyzeMarket(candles, depth);
  const signal = analysis.direction === 'NEUTRAL' || analysis.confidence < number(process.env.SCANNER_MIN_CONFIDENCE || 75)
    ? null
    : {
        id: randomUUID(), symbol: item.symbol, exchange: item.exchange, marketType: item.marketType,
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
    const prior = state.signals.find(x => x.exchange === signal.exchange && x.marketType === signal.marketType && x.symbol === signal.symbol && x.direction === signal.direction && Date.now() - Date.parse(x.createdAt) < cooldown);
    if (!prior) {
      state.signals.unshift(signal);
      state.signals.length = Math.min(state.signals.length, 2000);
      if (getDatabaseState().enabled) {
        try { await dbQuery('INSERT INTO scanner_signals(id,exchange_name,market_type,symbol,direction,timeframe,entry_price,stop_loss,take_profits,confidence,score,indicators,quote_volume,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [signal.id,signal.exchange,signal.marketType,signal.symbol,signal.direction,signal.timeframe,signal.entry,signal.stopLoss,JSON.stringify(signal.takeProfits),signal.confidence,signal.score,JSON.stringify(signal.indicators),signal.quoteVolume,signal.status,new Date(signal.createdAt)]); }
        catch (error) { state.lastError = 'Signal persistence: ' + error.message; }
      }
    }
  }
  return { symbol: item.symbol, exchange: item.exchange, marketType: item.marketType, direction: analysis.direction, confidence: analysis.confidence, signalCreated: Boolean(signal) };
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

export async function initializeMarketScanner() {
  if (!getDatabaseState().enabled) return;
  await dbQuery(`CREATE TABLE IF NOT EXISTS scanner_signals (id CHAR(36) PRIMARY KEY, exchange_name VARCHAR(20) NOT NULL, market_type VARCHAR(12) NOT NULL, symbol VARCHAR(30) NOT NULL, direction ENUM('LONG','SHORT') NOT NULL, timeframe VARCHAR(10) NOT NULL, entry_price DECIMAL(30,12) NOT NULL, stop_loss DECIMAL(30,12) NOT NULL, take_profits JSON NOT NULL, confidence TINYINT UNSIGNED NOT NULL, score INT NOT NULL, indicators JSON NOT NULL, quote_volume DECIMAL(30,8) NOT NULL, status VARCHAR(24) NOT NULL DEFAULT 'PAPER_SIGNAL', created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, INDEX idx_scanner_symbol_time(symbol,created_at), INDEX idx_scanner_market_time(exchange_name,market_type,created_at))`);
  const rows = await dbQuery('SELECT * FROM scanner_signals ORDER BY created_at DESC LIMIT 2000');
  state.signals = rows.map(r => ({ id:r.id, exchange:r.exchange_name, marketType:r.market_type, symbol:r.symbol, direction:r.direction, timeframe:r.timeframe, entry:Number(r.entry_price), stopLoss:Number(r.stop_loss), takeProfits:typeof r.take_profits==='string'?JSON.parse(r.take_profits):r.take_profits, confidence:r.confidence, score:r.score, indicators:typeof r.indicators==='string'?JSON.parse(r.indicators):r.indicators, quoteVolume:Number(r.quote_volume), status:r.status, liveExecution:false, createdAt:new Date(r.created_at).toISOString() }));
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
  const { signals, ...publicState } = state;
  return { ...publicState, symbols: state.symbols.length, marketTypes: state.marketTypes, pendingSymbols: Math.max(0, state.symbols.length - state.cursor), intervalMs: boundedInt(process.env.SCANNER_INTERVAL_MS, 60000, 15000, 3600000), batchSize: boundedInt(process.env.SCANNER_BATCH_SIZE, 12, 1, 40), timeframe: process.env.SCANNER_TIMEFRAME || '15m', minConfidence: number(process.env.SCANNER_MIN_CONFIDENCE || 75), liveExecution: false };
}
export function getScannerSignals() { return state.signals; }
export async function runScannerCycle() { await cycle(); return getScannerState(); }
