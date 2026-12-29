import { Router } from 'express';
import { getTicker } from '../services/exchanges.js';
import { listSources, ingestSignal, queuePaperCopy, getSignals, getPaperQueue, getSnapshots, getSyncState } from '../services/copyEngine.js';

export const copyRouter = Router();

copyRouter.get('/status', (_req, res) => res.json({
  success: true, mode: 'copy-and-sync', sources: listSources(),
  sync: getSyncState(), snapshotCount: getSnapshots().length,
  signalCount: getSignals().length, paperQueueCount: getPaperQueue().length,
  liveTradeExecution: false
}));
copyRouter.get('/sources', (_req, res) => res.json({ success: true, data: listSources() }));
copyRouter.get('/snapshots', (_req, res) => res.json({ success: true, sync: getSyncState(), data: getSnapshots() }));

copyRouter.get('/sync/:symbol', async (req, res, next) => {
  try {
    const symbol = String(req.params.symbol).toUpperCase();
    if (!/^[A-Z0-9]{5,20}$/.test(symbol)) return res.status(400).json({ success: false, error: 'Invalid symbol' });
    const [binance, bybit] = await Promise.allSettled([getTicker('binance', symbol), getTicker('bybit', symbol)]);
    res.json({ success: true, symbol, syncedAt: new Date().toISOString(), data: {
      binance: binance.status === 'fulfilled' ? binance.value : { unavailable: true, reason: binance.reason.message },
      bybit: bybit.status === 'fulfilled' ? bybit.value : { unavailable: true, reason: bybit.reason.message }
    }});
  } catch (error) { next(error); }
});

copyRouter.post('/signals', (req, res) => {
  const { symbol, direction } = req.body || {};
  if (!symbol || !/^[A-Z0-9]{5,20}$/i.test(String(symbol))) return res.status(400).json({ success: false, error: 'Valid symbol is required' });
  if (!['LONG', 'SHORT', 'NEUTRAL'].includes(direction)) return res.status(400).json({ success: false, error: 'direction must be LONG, SHORT or NEUTRAL' });
  const signal = ingestSignal(req.body);
  res.status(201).json({ success: true, data: signal, message: 'Signal copied into BOTGACH inbox; no order was placed.' });
});
copyRouter.get('/signals', (_req, res) => res.json({ success: true, data: getSignals() }));
copyRouter.post('/signals/:id/paper-copy', (req, res) => {
  const queued = queuePaperCopy(req.params.id);
  if (!queued) return res.status(404).json({ success: false, error: 'Signal not found' });
  res.status(202).json({ success: true, data: queued, message: 'Added to paper-copy queue only. Live execution is disabled.' });
});
copyRouter.get('/paper-queue', (_req, res) => res.json({ success: true, data: getPaperQueue(), liveExecution: false }));
