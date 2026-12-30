import axios from 'axios';

const bases = {
  binance: process.env.BINANCE_BASE_URL || 'https://api.binance.com',
  bybit: process.env.BYBIT_BASE_URL || 'https://api.bybit.com'
};
const futuresBases = {
  binance: process.env.BINANCE_FUTURES_BASE_URL || 'https://fapi.binance.com',
  bybit: process.env.BYBIT_BASE_URL || 'https://api.bybit.com'
};
const bybitIntervals = { '1m':'1', '3m':'3', '5m':'5', '15m':'15', '30m':'30', '1h':'60', '2h':'120', '4h':'240', '6h':'360', '12h':'720', '1d':'D', '1w':'W', '1M':'M' };
const api = (exchange, marketType = 'spot') => {
  const baseURL = marketType === 'linear' ? futuresBases[exchange] : bases[exchange];
  if (!baseURL) throw Object.assign(new Error('Use exchange=binance or bybit'), { status: 400 });
  if (!['spot', 'linear'].includes(marketType)) throw Object.assign(new Error('marketType must be spot or linear'), { status: 400 });
  return axios.create({ baseURL, timeout: 12000 });
};
export async function getPrice(exchange, symbol, marketType = 'spot') {
  const c = api(exchange, marketType);
  if (exchange === 'binance') {
    const path = marketType === 'linear' ? '/fapi/v1/ticker/price' : '/api/v3/ticker/price';
    return (await c.get(path, { params: { symbol } })).data;
  }
  const d = (await c.get('/v5/market/tickers', { params: { category: marketType, symbol } })).data;
  if (d.retCode !== 0 || !d.result.list[0]) throw new Error(d.retMsg || 'Symbol not found');
  return { symbol, price: d.result.list[0].lastPrice };
}
export async function getTicker(exchange, symbol, marketType = 'spot') {
  const c = api(exchange, marketType);
  if (exchange === 'binance') {
    const path = marketType === 'linear' ? '/fapi/v1/ticker/24hr' : '/api/v3/ticker/24hr';
    return (await c.get(path, { params: { symbol } })).data;
  }
  const d = (await c.get('/v5/market/tickers', { params: { category: marketType, symbol } })).data;
  if (d.retCode !== 0 || !d.result.list[0]) throw new Error(d.retMsg || 'Symbol not found');
  return d.result.list[0];
}
export async function getKlines(exchange, symbol, interval, limit, marketType = 'spot') {
  const c = api(exchange, marketType);
  if (exchange === 'binance') {
    const path = marketType === 'linear' ? '/fapi/v1/klines' : '/api/v3/klines';
    const rows = (await c.get(path, { params: { symbol, interval, limit } })).data;
    return rows.map(r => ({ time: r[0], open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5], closeTime: r[6] }));
  }
  if (!bybitIntervals[interval]) throw Object.assign(new Error('Unsupported Bybit interval'), { status: 400 });
  const d = (await c.get('/v5/market/kline', { params: { category: marketType, symbol, interval: bybitIntervals[interval], limit } })).data;
  if (d.retCode !== 0) throw new Error(d.retMsg);
  return d.result.list.reverse().map(r => ({ time: +r[0], open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] }));
}
export async function getDepth(exchange, symbol, limit, marketType = 'spot') {
  const c = api(exchange, marketType);
  if (exchange === 'binance') {
    const path = marketType === 'linear' ? '/fapi/v1/depth' : '/api/v3/depth';
    return (await c.get(path, { params: { symbol, limit } })).data;
  }
  const d = (await c.get('/v5/market/orderbook', { params: { category: marketType, symbol, limit } })).data;
  if (d.retCode !== 0) throw new Error(d.retMsg);
  return d.result;
}
export async function getExchangeInfo(exchange, marketType = 'spot') {
  const c = api(exchange, marketType);
  if (exchange === 'binance') {
    const path = marketType === 'linear' ? '/fapi/v1/exchangeInfo' : '/api/v3/exchangeInfo';
    return (await c.get(path)).data;
  }
  const d = (await c.get('/v5/market/instruments-info', { params: { category: marketType, limit: 1000 } })).data;
  if (d.retCode !== 0) throw new Error(d.retMsg);
  return d.result;
}
