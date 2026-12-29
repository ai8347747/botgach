# BOTGACH API

Public crypto market intelligence API for Asraful Crypto Signal Bot and DeltaRiver.

## Features
- Binance and Bybit public spot market data
- REST endpoints for price, 24h ticker, candles, order book and exchange metadata
- Binance ticker WebSocket relay
- Rule-based market analysis: EMA, RSI, ATR and order-book imbalance
- API-key protection, rate limiting, validation and health endpoint
- MySQL 8 schema for optional persistence

## Run
Requires Node.js 20+.
1. Copy .env.example to .env
2. Run npm install
3. Run npm run dev
4. Open http://localhost:5000/api/health

## Endpoints
- GET /api/health
- GET /api/market/price/BTCUSDT?exchange=binance
- GET /api/market/ticker/BTCUSDT?exchange=bybit
- GET /api/market/klines/BTCUSDT?interval=15m&limit=200
- GET /api/market/depth/BTCUSDT?limit=20
- GET /api/market/exchange-info
- GET /api/market/analysis/BTCUSDT?interval=15m
- WebSocket: ws://localhost:5000/ws/market?symbol=btcusdt

Set API_KEY in .env and send x-api-key to protect endpoints. Never commit real credentials.

No order placement or automated trading is implemented. Analysis is rule-based, not a trained AI model, and is not financial advice.
