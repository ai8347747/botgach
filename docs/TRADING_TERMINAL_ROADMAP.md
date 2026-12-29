# BOTGACH Trading Terminal — Research & Build Specification

## Goal
Build an original, self-hosted crypto trading terminal with TradingView-like charting workflows and a modular indicator marketplace/catalog. The terminal may discover, import, and adapt only public/open-source scripts under compatible licenses, or independently implement documented mathematical indicators. It must not scrape private/protected/invite-only scripts, bypass paywalls, extract hidden source, or reproduce proprietary code/assets.

## Verified platform/library constraints (reviewed 2026-12-30)
- TradingView Lightweight Charts is open-source under Apache 2.0. It renders charts but does not provide market data or built-in indicators; the application must supply data and implement indicators. The library requires TradingView attribution.
- TradingView Advanced Charts / Trading Platform are proprietary libraries with access/licensing requirements; do not bundle them without an applicable license.
- TradingView Pine scripts can be Open, Protected, or Invite-only. Protected and Invite-only source code is not publicly viewable. Treat those scripts as unavailable for source copying.
- Public/open-source script code may be studied and reused only where its license and attribution requirements permit. Track each imported script's origin, license, version, and attribution.

## Terminal modules
1. Multi-exchange market data adapter (Binance/Bybit initially; adapters plug-in based).
2. Streaming gateway (WebSocket), reconnect/backoff, heartbeat, stale-feed alarms.
3. Chart workspace: candlestick, OHLC bars, line, area, baseline, histogram; multi-panel layouts; synchronized symbol/timeframe/crosshair; saved layouts.
4. Drawing tools: trendline, ray, horizontal/vertical line, rectangle, channel, Fibonacci retracement/extension, pitchfork, text/notes; undo/redo and persistence.
5. Indicator catalog with search, category, favorites, parameter presets, add/remove, visibility, pane/overlay, export/import.
6. Indicator runtime: deterministic calculation interface, warm-up requirements, NaN handling, incremental updates, versioned outputs and unit tests.
7. Screener: symbol universe, filters, indicator conditions, sorting, saved scans.
8. Alerts: price/indicator/crossing/strategy conditions, deduplication, cooldown, delivery log.
9. Replay/backtest: historical candles, bar-by-bar execution simulation, fees/slippage/funding assumptions, no look-ahead, out-of-sample reports.
10. Order-flow tools: order book depth, imbalance, trade tape, volume delta/CVD, footprint/cluster, VWAP bands; clearly label exchange/source coverage and aggregation assumptions.
11. Paper trading and portfolio simulator. Live order routing remains OFF until separately requested, tested, and explicitly enabled.
12. Plugin/indicator SDK with sandboxing, resource limits, permissions and signature/manifest validation.

## Indicator catalog — independently implementable families
### Trend / moving averages
SMA, EMA, WMA, VWMA, RMA/SMMA, DEMA, TEMA, HMA, KAMA, ALMA, ZLEMA, Ichimoku, Supertrend, Parabolic SAR, ADX/DMI, Aroon, linear-regression slope.

### Momentum / oscillators
RSI, Stochastic, Stoch RSI, MACD, PPO, ROC, Momentum, CCI, Williams %R, MFI, CMO, Awesome Oscillator, TRIX, Fisher Transform.

### Volatility
ATR, True Range, Bollinger Bands, Keltner Channels, Donchian Channels, Historical Volatility, Chaikin Volatility, Choppiness Index.

### Volume / flow
Volume, OBV, Accumulation/Distribution, Chaikin Money Flow, Chaikin Oscillator, VWAP, Anchored VWAP, Volume Profile (where sufficient trade/volume data exists), Ease of Movement, Force Index, Cumulative Volume Delta (requires trade-side classification assumptions).

### Market structure / price action
Pivot points, fractals, swing highs/lows, support/resistance zones, Fibonacci retracements/extensions, trend channels, fair-value-gap and order-block heuristics. These are rule definitions, not universal market facts; document parameters and repainting behavior.

### Patterns / statistics
Candlestick pattern library, correlation, rolling beta, z-score, rolling regression, Hurst estimate, regime classification, anomaly detection. Pattern detectors must publish precision/recall test methodology and avoid implying certainty.

## Paid/proprietary indicator handling
- Do not clone hidden source or claim bit-for-bit parity with paid protected/invite-only scripts.
- For a paid indicator, create an original alternative only from public descriptions, user-provided authorized specifications, or independently derived published mathematical definitions.
- Clearly name it as BOTGACH implementation, not the vendor's product. Record differences, inputs, output semantics, repainting behavior and validation.
- If the user supplies a script they own or have permission to use, preserve its license and provenance before adapting it.

## Import/discovery pipeline
- Discover public/open-source indicator listings and source repositories.
- Parse only accessible source and supported formats (initially JSON manifest + JS/TS modules; Pine source can be reviewed manually, not executed as Pine).
- Require license allowlist (MIT, Apache-2.0, BSD-2/3-Clause, MPL-2.0, GPL only after explicit compatibility decision).
- Store metadata: id, name, author, source URL, license, version, checksum, dependencies, inputs, outputs, overlay/pane, repainting notes, attribution.
- Reject protected/invite-only/private content, binaries with unclear provenance, obfuscated scripts, and sources with incompatible/unknown licenses.
- Run imported code in a restricted worker/sandbox with no filesystem/network access and CPU/memory/time limits.

## Acceptance criteria
- No live trading calls or exchange private keys in the chart/indicator runtime.
- Every indicator has formula reference, parameter schema, warm-up rules, test fixtures, and deterministic results.
- Backtests include fees, slippage and funding where applicable and guard against look-ahead/repainting.
- Market data source, exchange, symbol, interval, timezone and data gaps are visible.
- Imported source provenance and license are visible in the UI.
- Mobile and desktop layouts tested; performance tested on large candle histories.
