# BOTGACH Independent Indicator & AI Code-Generation Engine

## Product requirement
BOTGACH should be able to discover public indicator ideas, evaluate their licenses and provenance, implement original equivalents from published mathematical definitions, test them, and package approved implementations for its own terminal. This includes premium-style capabilities where their public behavior/formula can be independently specified. It does not mean copying protected source code, bypassing paywalls, or claiming exact parity with proprietary products.

## Non-negotiable boundaries
- Never scrape, extract, decompile, or reproduce protected/invite-only/private source.
- Never bypass paywalls, account controls, API restrictions, or license checks.
- Public code is imported only when its license is known and compatible; preserve notices, attribution, version and source URL.
- If no compatible source license exists, implement a clean-room original from public formula descriptions or user-authorized specifications.
- Label outputs "BOTGACH implementation"; document deviations and validation limits.
- No arbitrary generated JavaScript execution in the API process. Use a constrained indicator manifest/DSL and reviewed templates only.
- AI-generated code is untrusted: static analysis, schema checks, deterministic tests, sandbox execution, review and explicit approval required before publishing.
- No exchange private keys or live order execution in the indicator runtime.

## Engine architecture
1. Discovery connectors: curated public registries, GitHub repositories and public documentation. Store source metadata, license evidence, retrieval time and checksum.
2. License/provenance gate: allowlist MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause and MPL-2.0 initially. GPL family requires explicit compatibility review. Unknown, proprietary, protected and invite-only content is rejected for source import.
3. Formula knowledge base: normalized indicator definitions with inputs, parameters, equations, initialization, warm-up length, missing-data behavior, output series, repainting/look-ahead notes and reference citations.
4. Code-generation planner: translate a formula spec into a typed, declarative manifest; select approved implementation templates; never accept arbitrary executable source from prompts.
5. Runtime SDK: pure functions over OHLCV arrays; deterministic output; incremental update interface; versioned outputs; no filesystem/network access.
6. Validation lab: fixtures, edge cases, property tests, cross-check against independently calculated reference values, numerical tolerances, look-ahead and repainting tests.
7. Approval & registry: draft -> generated -> tests-passed -> reviewed -> published; immutable versions, checksums and provenance.
8. Terminal integration: indicator search, category, favorites, settings, pane/overlay, multi-timeframe inputs, presets, alerts, export/import and performance metrics.
9. Backtest integration: realistic fees, slippage, funding, latency, no future leakage, out-of-sample and walk-forward validation.
10. Optional AI provider: adapter interface for an authorized LLM. If no provider/API key is configured, use deterministic templates and state clearly that generation is template-based, not AI.

## Initial original formula catalogue
Trend: SMA, EMA, WMA, VWMA, RMA/SMMA, DEMA, TEMA, HMA, KAMA, ALMA, ZLEMA, Ichimoku, Supertrend, Parabolic SAR, ADX/DMI, Aroon, linear regression.
Momentum: RSI, Stochastic, Stoch RSI, MACD, PPO, ROC, CCI, Williams %R, MFI, CMO, Awesome Oscillator, TRIX, Fisher Transform.
Volatility: True Range, ATR, Bollinger Bands, Keltner, Donchian, Historical Volatility, Chaikin Volatility, Choppiness.
Volume/flow: OBV, A/D, Chaikin Money Flow, Chaikin Oscillator, VWAP, Anchored VWAP, Volume Profile, Ease of Movement, Force Index, CVD with explicit trade-side classification caveats.
Structure: pivots, fractals, swing highs/lows, support/resistance zones, Fibonacci, channels, FVG and order-block heuristics with fully documented parameters and repainting rules.
Statistics: correlation, beta, z-score, rolling regression, Hurst estimate, regime classification and anomaly detection.

## Paid-feature equivalence workflow
For each premium feature:
1. Record the public feature description and source URL, or the user's authorized specification.
2. Separate observable behavior from hidden implementation.
3. Write an independent mathematical/behavioral specification.
4. Implement from first principles or compatible open source.
5. Compare against synthetic and public sample data where legally available.
6. Publish a comparison report describing matches, differences, limitations and parameter mapping.
7. Do not use vendor names/logos in a way that implies endorsement or exact proprietary equivalence.

## Code generation API lifecycle
POST /api/indicators/spec validates a declarative formula specification.
POST /api/indicators/generate creates a draft implementation from approved templates.
POST /api/indicators/:id/test runs fixture and property tests in a restricted worker.
POST /api/indicators/:id/publish publishes only a test-passed and reviewed version.
GET /api/indicators lists published implementations and provenance.
GET /api/indicators/:id returns formula, parameters, outputs, test report and license/provenance.
All generation, testing and publish actions require API authentication. Publishing also requires explicit reviewer approval.

## Required metadata
id, displayName, category, formulaSummary, formulaReference, paramsSchema, inputs, outputs, warmupBars, missingDataPolicy, repainting, lookaheadRisk, version, implementationHash, generatedBy, generationMode, sourceUrl, sourceLicense, attribution, tests, approvalStatus, createdAt.

## Quality gates
- Unit tests and property tests for every function.
- Stable deterministic outputs across runs.
- No NaN/Infinity in valid output ranges.
- Warm-up and null handling explicit.
- No look-ahead in historical calculations.
- Repainting behavior explicitly disclosed.
- Benchmark CPU and memory on 1k/10k/100k bars.
- Code-generation sandbox and resource quotas.
- API authentication, rate limits, audit log and approval gate.
- No live execution integration in this subsystem.
