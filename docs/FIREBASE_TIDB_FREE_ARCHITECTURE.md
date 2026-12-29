# BOTGACH: Firebase Hosting + separate Node API + TiDB

## Free-tier architecture
- Firebase Hosting (Spark): static React/Vite terminal only.
- Render Free Web Service: Node/Express API container. Free services spin down after 15 minutes idle, can take about a minute to wake, have ephemeral local filesystems and are not production-grade. Monitor free instance hours and outbound usage.
- TiDB Cloud Starter: MySQL-protocol database. Use the cluster's exact connection values and TLS CA file.

Firebase Spark cannot host the Node/Express API as a persistent server. Do not use Firebase Cloud Functions/App Hosting for this $0 architecture because those server products require billing/Blaze.

## Firebase Hosting setup
1. Create or select a Firebase project on Spark.
2. From repository root install Firebase CLI: `npm install -g firebase-tools`.
3. Run `firebase login`, then `firebase use --add` and select the project.
4. Build the terminal from `terminal/`: `npm ci` (or `npm install` if no lockfile), then `npm run build`.
5. Deploy from repository root: `firebase deploy --only hosting`.
6. Firebase Hosting serves `terminal/dist`; SPA routes rewrite to index.html.

Set `VITE_BOTGACH_API` at build time to the deployed Render API URL, then rebuild and redeploy the terminal. Never put API_KEY, DB_PASSWORD, TiDB credentials, or provider keys in VITE_* variables: browser variables are public.

## Render API setup
1. Connect this GitHub repository to Render as a Web Service using the included `render.yaml` Blueprint (Docker runtime, Free plan).
2. Set the TiDB values in Render Environment: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME=botgach, DB_ENABLED=true, DB_SSL=true.
3. For TLS, set DB_SSL_CA to the path of a TiDB CA PEM file available inside the container. Do not assume a file downloaded to a phone is present in Render. Upload/commit only a public CA certificate obtained from the provider and verified against its official connection instructions; otherwise use provider-documented system trust roots. Never commit private keys or passwords.
4. Set CORS_ORIGIN to the exact Firebase Hosting origin (for example https://PROJECT_ID.web.app; use your real project ID).
5. Render's generated API_KEY protects the API. Current browser terminal does not implement a safe server-side session/proxy, so do not place this API_KEY into VITE_BOTGACH_API_KEY. Before exposing protected API access to browsers, add a same-origin authenticated proxy/session or separate public read-only endpoints with strict rate limiting and no signal-ingest access.
6. Deploy, then verify GET /api/health and authenticated /api/copy/status from a trusted server-side client.

## Current limits / security
- $0 tiers are best-effort development tiers, not reliable 24/7 trading infrastructure.
- Render Free sleeps after 15 minutes idle and has monthly instance-hour and outbound-traffic limits.
- TiDB Starter has usage quotas; check its current limits and backup/export regularly.
- Firebase Hosting Spark is static hosting only; it does not run this Express server.
- Keep live order execution disabled. This architecture is research/paper-trading only.
- MySQL persistence code is committed, but the deployed TiDB connection is NOT verified until the API reports database.connected=true.
