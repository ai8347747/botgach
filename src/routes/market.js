import { Router } from 'express';
import { getPrice, getTicker, getKlines, getDepth, getExchangeInfo } from '../services/exchanges.js';
import { analyzeMarket } from '../services/analysis.js';
export const marketRouter = Router();
const validateSymbol = (req, res, next) => {
  req.symbol = String(req.params.symbol || '').toUpperCase();
  if (!/^[A-Z0-9]{5,20}$/.test(req.symbol)) return res.status(400).json({ success: false, error: 'Invalid symbol' });
  next();
};
const exchangeOf = req => String(req.query.exchange || 'binance').toLowerCase();
const marketTypeOf = req => String(req.query.marketType || 'spot').toLowerCase();
marketRouter.get('/price/:symbol', validateSymbol, async (req, res, next) => { try { res.json({ success: true, data: await getPrice(exchangeOf(req), req.symbol, marketTypeOf(req)) }); } catch (e) { next(e); } });
marketRouter.get('/ticker/:symbol', validateSymbol, async (req, res, next) => { try { res.json({ success: true, data: await getTicker(exchangeOf(req), req.symbol, marketTypeOf(req)) }); } catch (e) { next(e); } });
marketRouter.get('/klines/:symbol', validateSymbol, async (req, res, next) => { try { const interval = String(req.query.interval || '15m'); const limit = Math.min(1000, Math.max(20, Number(req.query.limit || 200))); res.json({ success: true, data: await getKlines(exchangeOf(req), req.symbol, interval, limit, marketTypeOf(req)) }); } catch (e) { next(e); } });
marketRouter.get('/depth/:symbol', validateSymbol, async (req, res, next) => { try { const limit = Math.min(100, Math.max(5, Number(req.query.limit || 20))); res.json({ success: true, data: await getDepth(exchangeOf(req), req.symbol, limit, marketTypeOf(req)) }); } catch (e) { next(e); } });
marketRouter.get('/exchange-info', async (req, res, next) => { try { res.json({ success: true, data: await getExchangeInfo(exchangeOf(req), marketTypeOf(req)) }); } catch (e) { next(e); } });
marketRouter.get('/analysis/:symbol', validateSymbol, async (req, res, next) => { try { const exchange = exchangeOf(req); const interval = String(req.query.interval || '15m'); const candles = await getKlines(exchange, req.symbol, interval, 200, marketTypeOf(req)); const depth = await getDepth(exchange, req.symbol, 20, marketTypeOf(req)); res.json({ success: true, exchange, symbol: req.symbol, interval, data: analyzeMarket(candles, depth) }); } catch (e) { next(e); } });
