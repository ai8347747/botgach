# BOTGACH deployment and AI provider configuration

## Important: GitHub Actions secrets are not runtime server secrets

A secret named `OPENAI_API_KEY` under **GitHub → Settings → Secrets and variables → Actions** is available only to workflows that explicitly reference it. It does not automatically configure a separately hosted BOTGACH API server.

For the live API, open the environment/secret settings of the service that runs `npm start` and add:
- `OPENAI_API_KEY`: your OpenAI API key
- `OPENAI_MODEL`: optional; defaults to `gpt-4.1-mini`
- `API_KEY`: a separate strong private key used by BOTGACH API clients
- `CORS_ORIGIN`: your trusted frontend origin (avoid `*` in production)

Optionally add `GEMINI_API_KEY` and `GEMINI_MODEL` to enable Gemini as a second provider. Never place provider keys in the browser app, public repository, screenshots, or chat.

After saving runtime variables, restart/redeploy the backend. Verify:
1. `GET /api/health` returns `status: ok`.
2. `GET /api/ai/status` with the required `x-api-key` reports `providers.openai.configured: true`.
3. Send a small test request to `POST /api/ai/engineering-plan` with `provider: openai`.

A configured flag confirms only that a non-empty environment variable exists; it does not prove the key is valid. The engineering-plan request is the provider connectivity check and may consume API credits.

## Current safety boundaries

- AI responses are untrusted proposals, not automatically applied code.
- Drafts require human review; static validation is not a security sandbox.
- Live order execution and automatic execution remain disabled.
- Do not add exchange trading credentials to CI or the AI provider environment unless a separately reviewed feature requires them.
- Market snapshots and copy inbox data are currently in-memory; they reset when the server restarts. Database persistence still needs implementation before production use.

## CI provider tests

`npm test` uses mocked HTTP responses for OpenAI and Gemini. These tests do not call paid APIs and do not require real provider keys.
