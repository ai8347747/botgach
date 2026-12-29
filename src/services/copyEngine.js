import { randomUUID } from 'node:crypto';

const signals = [];
const paperQueue = [];
const MAX_ITEMS = 500;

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
    paperQueue.unshift({
      id: randomUUID(),
      signalId: id,
      symbol: signal.symbol,
      direction: signal.direction,
      status: 'PAPER_QUEUED',
      liveExecution: false,
      createdAt: new Date().toISOString()
    });
    signal.status = 'PAPER_QUEUED';
  }
  return paperQueue.find(item => item.signalId === id);
}

export function getSignals() { return signals; }
export function getPaperQueue() { return paperQueue; }
