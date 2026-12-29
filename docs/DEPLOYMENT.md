# BOTGACH deployment

Build and run the API container:

```sh
docker build -t botgach-api .
docker run --rm -p 5000:5000 --env-file .env botgach-api
```

Production environment:
- NODE_ENV=production
- PORT (platform-provided port is supported)
- API_KEY (generate a strong, unique API key; never reuse an AI provider key)
- CORS_ORIGIN (exact trusted frontend origin, not *)
- OPENAI_API_KEY (optional; enables OpenAI features)
- GEMINI_API_KEY (optional; enables Gemini)

The container health check calls /api/health. Build the terminal separately with VITE_BOTGACH_API set to the deployed API origin.

Security: never put a long-lived API_KEY in a VITE_* variable; Vite variables are embedded in public browser assets. A public terminal needs a server-side proxy/session layer before using API_KEY from a browser. Use a private test deployment until that is implemented.

The Dockerfile prepares the API for container hosting but does not deploy it. A hosting account and runtime secrets are still required. MySQL persistence is not connected to the runtime yet; snapshots and signal queues remain in-memory and reset after restart. This is not production-ready for persistent signal storage.
