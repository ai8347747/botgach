# BOTGACH API

Public crypto market intelligence and authorized copy/sync API for Asraful Crypto Signal Bot and DeltaRiver.

## Features
- Binance and Bybit public spot market data
- REST endpoints for price, 24h ticker, candles, order book and exchange metadata
- Binance ticker WebSocket relay
- Rule-based market analysis: EMA, RSI, ATR and order-book imbalance
- Automatic periodic market snapshot sync for configured symbols across Binance and Bybit
- Authorized signal ingestion through API endpoint and paper-copy queue
- API-key protection, rate limiting and health endpoint

## Run
Requires Node.js 20+.
1. Copy .env.example to .env and set a strong API_KEY before deployment.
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

## 24/7 Market Scanner

The rotating scanner discovers eligible USDT spot and linear perpetual markets from Binance and Bybit exchange metadata, then scans them in bounded batches to respect public API limits. It evaluates 15m candles, order-book imbalance, EMA trend, RSI and ATR; only non-neutral candidates above the configured confidence and liquidity thresholds become paper signals. The scanner cycles through the discovered universe continuously; it does not claim every symbol is queried simultaneously. Signals are deduplicated by exchange, symbol and direction during the cooldown window.

- `GET /api/scanner/status` reports discovered markets, scan progress, failures and configuration.
- `GET /api/scanner/signals?limit=100` returns generated paper signals.\n- `POST /api/scanner/scan-now` triggers one additional scan batch.\n- Market data endpoints accept `marketType=spot` or `marketType=linear` (for example `/api/market/ticker/BTCUSDT?exchange=binance&marketType=linear`).\n- When MySQL/TiDB is enabled, scanner signals are stored in `scanner_signals` and reloaded at startup.
- `SCANNER_INTERVAL_MS` controls the batch interval (minimum 15 seconds).
- `SCANNER_BATCH_SIZE` controls markets per batch (1–40).
- `SCANNER_CONCURRENCY` controls concurrent symbol analyses (1–5).
- `SCANNER_TIMEFRAME`, `SCANNER_MIN_QUOTE_VOLUME_USDT`, `SCANNER_MIN_CONFIDENCE` and `SCANNER_SIGNAL_COOLDOWN_MS` tune filtering.

This first scanner release uses public exchange APIs and deterministic rule-based analysis. It does not scrape arbitrary websites, train itself, or autonomously write production code. News/web research and reviewed AI-assisted code generation are separate integrations. A continuously running host is required for uninterrupted 24/7 operation; free services may sleep.

## Copy and sync endpoints
- GET /api/copy/status
- GET /api/copy/sources
- GET /api/copy/snapshots
- GET /api/copy/sync/BTCUSDT
- POST /api/copy/signals (ingest signals from sources you own or are authorized to use)
- GET /api/copy/signals
- POST /api/copy/signals/:id/paper-copy
- GET /api/copy/paper-queue

Automatic market sync runs at startup and then every COPY_SYNC_INTERVAL_MS (minimum 15 seconds). Configure COPY_SYMBOLS as a comma-separated list, up to 20 symbols.

## Security and execution policy
Set a strong API_KEY and send it as x-api-key. Keep .env private; never commit exchange secrets or database passwords. Only ingest feeds you own or are authorized to use. No private-channel scraping or access-control bypass is supported.

**Live order execution is disabled.** Signal copying only adds an item to the BOTGACH inbox or paper-copy queue; it never places a real trade. Market snapshots and copy inbox are currently held in memory and reset when the process restarts. SQL schemas are provided for persistence integration.

Analysis is rule-based, not a trained AI model, and is not financial advice.

## Trading Terminal
A separate React/Vite frontend is available in [`terminal/`](terminal/README.md). It uses TradingView Lightweight Charts and the existing BOTGACH market API. Run it with `cd terminal && npm install && npm run dev`. Terminal implementation status and next milestones are documented in its README. Live trading remains disabled.

## Indicator Intelligence & Code Generation
- `GET /api/indicators` lists original BOTGACH formula templates.
- `POST /api/indicators/calculate` calculates a listed indicator over supplied OHLCV candles.
- `POST /api/indicators/generate` creates a draft from an approved template; it does not execute generated arbitrary code.
- `GET /api/indicators/drafts/:id` retrieves a draft.

Initial templates: Bollinger Bands, Donchian Channel, Stochastic, CCI, Williams %R, OBV, MFI and Supertrend. These are BOTGACH clean-room formula implementations, not exact copies of proprietary paid scripts. See `docs/AI_INDICATOR_CODEGEN_SPEC.md` for the discovery, licensing, AI-provider, sandbox, testing and approval architecture. Current generator is deterministic/template-based; an external authorized AI model provider is not connected yet.

### Indicator API examples
All routes below use the same `x-api-key` header when `API_KEY` is configured.

List supported formulas:
```http
GET /api/indicators
```

Calculate a formula with OHLCV data:
```http
POST /api/indicators/calculate
Content-Type: application/json

{
  "id": "supertrend",
  "params": { "period": 10, "multiplier": 3 },
  "candles": [
    { "open": 100, "high": 103, "low": 99, "close": 102, "volume": 1200 },
    { "open": 102, "high": 104, "low": 100, "close": 101, "volume": 900 }
  ]
}
```
The example above illustrates the request shape only; calculation requires at least two candles and the selected formula's full warmup history. Candle rows are limited to 5,000 per request.

Create a draft from an approved template:
```http
POST /api/indicators/generate
Content-Type: application/json

{ "template": "supertrend", "displayName": "My Supertrend", "params": { "period": 10, "multiplier": 3 } }
```
This currently creates a deterministic template draft, not arbitrary AI-written source code. Drafts require review and approval; the API does not execute drafts. Draft storage is in-memory and resets on restart.

### Development checks
- `npm run check` performs JavaScript syntax checks.
- `npm test` runs the Node.js built-in test suite.

## Optional Gemini AI engineering assistant
Set `GEMINI_API_KEY` only in the private server environment (or your hosting provider's secret manager); never commit a real key. `GEMINI_MODEL` defaults to `gemini-2.5-flash`.

- GET `/api/ai/status` reports whether the provider is configured without exposing credentials.
- POST `/api/ai/engineering-plan` accepts `{"task":"Review the Supertrend implementation and propose test cases","context":"Optional project context"}` and returns an untrusted engineering proposal.
- All AI output requires human review. This endpoint does not write repository files, execute generated code, or place orders.
- The API uses Google's `generateContent` REST endpoint and sends the key in the `x-goog-api-key` header.

## OpenAI + Gemini multi-provider AI
- Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL` in the server's private environment.
- Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` to enable Gemini too.
- `GET /api/ai/status` reports configuration state for both providers without exposing credentials.
- `POST /api/ai/engineering-plan` accepts `{"provider":"openai","task":"Review the indicator engine and propose additional unit tests","context":"BOTGACH API"}`. Use `provider: "gemini"` to select Gemini. If provider is omitted, OpenAI is preferred when configured, otherwise Gemini.
- The OpenAI adapter uses the Responses API with Bearer authentication. AI output remains an untrusted proposal requiring human approval; it is not written to GitHub or executed automatically.
- Never put API keys in source code, browser/mobile clients, screenshots, or chat messages. Use a server environment variable or hosting secret manager.

### AI code draft workflow
- `POST /api/ai/code-drafts` accepts `{"provider":"openai","task":"Add a robust EMA indicator with tests","targetFile":"src/services/indicators/ema.js","context":"Use the existing ESM style"}`.
- `GET /api/ai/code-drafts` lists draft metadata; `GET /api/ai/code-drafts/:id` retrieves the full proposal.
- Drafts are held in memory and reset on restart. The API does not write drafts to GitHub, execute them, or publish them. Review, tests and explicit approval are required.

- `POST /api/ai/code-drafts/:id/validate` performs static pattern and proposal-structure checks only. It does not execute code; passing validation is not a security guarantee. A real isolated sandbox and human review are still required before any code can be adopted.
