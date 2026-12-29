# BOTGACH API

Public crypto market intelligence and authorized copy/sync API for Asraful Crypto Signal Bot and DeltaRiver.

## Features
- Binance and Bybit public spot market data
- REST endpoints for price, 24h ticker, candles, order book and exchange metadata
- Binance ticker WebSocket relay
- Rule-based market analysis: EMA, RSI, ATR and order-book imbalance
- Authorized signal ingestion through an authenticated API endpoint
- Cross-exchange market data comparison/sync endpoint
- Paper-copy queue for mirrored signals
- API-key protection, rate limiting, validation and health endpoint
- MySQL 8 schemas for market and copy-engine records

## Run
Requires Node.js 20+.
1. Copy .env.example to .env
2. Run npm install
3. Run npm run dev
4. Open http://localhost:5000/api/health

## Market endpoints
- GET /api/market/price/BTCUSDT?exchange=binance
- GET /api/market/ticker/BTCUSDT?exchange=bybit
- GET /api/market/klines/BTCUSDT?interval=15m&limit=200
- GET /api/market/depth/BTCUSDT?limit=20
- GET /api/market/exchange-info
- GET /api/market/analysis/BTCUSDT?interval=15m
- WebSocket: ws://localhost:5000/ws/market?symbol=btcusdt

## Copy and sync endpoints
- GET /api/copy/status
- GET /api/copy/sources
- GET /api/copy/sync/BTCUSDT (fetches public Binance and Bybit ticker snapshots on demand)
- POST /api/copy/signals (ingest a signal from a source you own or are authorized to use)
- GET /api/copy/signals
- POST /api/copy/signals/:id/paper-copy (add a signal to the paper-copy queue)
- GET /api/copy/paper-queue

Example signal payload:
```json
{
  "source": "my-authorized-signal-feed",
  "symbol": "BTCUSDT",
  "direction": "LONG",
  "timeframe": "15m",
  "entry": 65000,
  "stopLoss": 64200,
  "takeProfits": [66000, 67000]
}
```

## Security and execution policy
Set a strong API_KEY in .env and send it as x-api-key. Keep .env private; never commit exchange secrets or database passwords. Only ingest feeds you own or are authorized to access. The project does not scrape private channels or bypass access controls.

**Live order execution is disabled.** Copying a signal only stores it in the BOTGACH inbox or paper-copy queue; it never places a real trade. Signal and market analysis are informational, not financial advice.

## MySQL
Import database/schema.sql, then database/copy-engine.sql. The current copy inbox and paper queue are in-memory at runtime; the SQL tables define the persistence layer for the next storage integration phase.
