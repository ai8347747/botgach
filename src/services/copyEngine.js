import { randomUUID } from 'node:crypto';
import { getTicker } from './exchanges.js';

const signals = [];
const paperQueue = [];
const snapshots = [];
const MAX_ITEMS = 500;
let syncTimer = null;
let lastSyncAt = null;
let lastSyncError = null;

export function listSources() {
  return [
    { id: 'binance-public', type: 'market-data', provider: 'Binance', mode: 'public-api', enabled: true },
    { id: 'bybit-public', type: 'market-data', provider: 'Bybit', mode: 'public-api', enabled: true },
    { id: 'trusted-webhook', type: 'signal-feed', provider: 'User-configured webhook', mode: 'authenticated-ingest', enabled: true }
  ];
}

export function ingestSignal(input) {
  const signal = {
    id: randomUUID(),
    source: String(input.source || 'trusted-webhook').slice(0, 80),
    symbol: String(input.symbol).toUpperCase(),
    direction: input.direction,
    timeframe: String(input.timeframe || '15m'),
    entry: input.entry ?? null,
    stopLoss: input.stopLoss ?? null,
    takeProfits: Array.isArray(input.takeProfits) ? input.takeProfits.slice(0, 5) : [],
    receivedAt: new Date().toISOString(),
    status: 'RECEIVED',
    execution: 'DISABLED'
  };
  signals.unshift(signal);
  if (signals.length > MAX_ITEMS) signals.length = MAX_ITEMS;
  return signal;
}

export function queuePaperCopy(id) {
  const signal = signals.find(item => item.id === id);
  if (!signal) return null;
  if (!paperQueue.some(item => item.signalId === id)) {
    paperQueue.unshift({ id: randomUUID(), signalId: id, symbol: signal.symbol, direction: signal.direction, status: 'PAPER_QUEUED', liveExecution: false, createdAt: new Date().toISOString() });
    signal.status = 'PAPER_QUEUED';
  }
  return paperQueue.find(item => item.signalId === id);
}

async function syncConfiguredMarkets() {
  const symbols = String(process.env.COPY_SYMBOLS || 'BTCUSDT,ETHUSDT').split(',').map(s => s.trim().toUpperCase()).filter(s => /^[A-Z0-9]{5,20}$/.test(s)).slice(0, 20);
  const exchanges = ['binance', 'bybit'];
  const results = await Promise.allSettled(symbols.flatMap(symbol => exchanges.map(async exchange => {
    const ticker = await getTicker(exchange, symbol);
    return { id: randomUUID(), exchange, symbol, ticker, syncedAt: new Date().toISOString() };
  })));
  for (const result of results) {
    if (result.status === 'fulfilled') snapshots.unshift(result.value);
  }
  snapshots.length = Math.min(snapshots.length, MAX_ITEMS);
  lastSyncAt = new Date().toISOString();
  const failures = results.filter(r => r.status === 'rejected');
  lastSyncError = failures.length ? failures.length + ' market source request(s) failed' : null;
}

export function startAutoSync() {
  if (syncTimer) return;
  const interval = Math.max(15000, Number(process.env.COPY_SYNC_INTERVAL_MS || 60000));
  syncConfiguredMarkets().catch(error => { lastSyncError = error.message; });
  syncTimer = setInterval(() => syncConfiguredMarkets().catch(error => { lastSyncError = error.message; }), interval);
  syncTimer.unref?.();
}

export function getSyncState() {
  return { enabled: Boolean(syncTimer), intervalMs: Math.max(15000, Number(process.env.COPY_SYNC_INTERVAL_MS || 60000)), symbols: String(process.env.COPY_SYMBOLS || 'BTCUSDT,ETHUSDT').split(',').map(s => s.trim().toUpperCase()), lastSyncAt, lastSyncError };
}
export function getSnapshots() { return snapshots; }
export function getSignals() { return signals; }
export function getPaperQueue() { return paperQueue; }
