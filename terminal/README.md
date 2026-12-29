# BOTGACH Trading Terminal

A separate React + Vite terminal frontend that consumes the existing BOTGACH API. It lives in /terminal and does not change the existing API routes or server behavior.

## Run locally
```bash
cd terminal
cp .env.example .env
npm install
npm run dev
```
Set VITE_BOTGACH_API to the BOTGACH API base URL. If API key protection is enabled, set VITE_BOTGACH_API_KEY for local/private deployments. Do not embed a long-lived secret in a publicly hosted browser app; use a server-side session/proxy for production.

## Current implementation
- Responsive dark trading-terminal shell
- Binance/Bybit spot selector, symbol and timeframe controls
- Candlestick chart using TradingView Lightweight Charts
- EMA 20, EMA 50, VWAP overlays and RSI pane
- 24h ticker, order book snapshot, API connection status
- Indicator catalog starter list and navigation scaffolds for screener, alerts and replay
- No exchange account access or order execution

## Next milestones
1. Add persisted chart layouts, drawing tools and multiple synchronized panes.
2. Add full indicator calculation catalog, parameter editor and pane routing.
3. Add market screener, alert rule engine and notifications.
4. Add trade tape, depth ladder, CVD and footprint aggregation with explicit data-source assumptions.
5. Add deterministic bar replay and backtesting with fees, slippage, funding and no-lookahead tests.
6. Add plugin discovery/import with license allowlist, provenance and sandboxing.

## Chart library
Uses TradingView Lightweight Charts, an Apache 2.0 open-source chart library. It requires TradingView attribution and does not provide market data or built-in indicators; BOTGACH supplies those separately. See https://tradingview.github.io/lightweight-charts/docs and https://github.com/tradingview/lightweight-charts.

Paid protected/invite-only scripts are not copied. Public code is reused only where its license permits; otherwise BOTGACH implements original alternatives from public mathematical descriptions. Live trading remains disabled.
