# BOTGACH deployment

## 1. Create a free MySQL-compatible database

Recommended $0 option: TiDB Cloud Starter (MySQL protocol compatible).
- Create a TiDB Cloud account and a Starter cluster.
- Choose MySQL compatibility and create a database named `botgach`.
- Create a database user and allow the backend host's outbound connection as required by TiDB.
- Copy the host, port, username, password and database name from the connection details. Never commit credentials.
- Use the provider's TLS connection option; BOTGACH supports `DB_SSL=true`.

Free quotas and availability are controlled by the provider and can change. TiDB Starter has monthly free usage limits; once a quota is exhausted, new connections can be denied. Keep a separate SQL backup/export. See the provider's current quota documentation before relying on it for important data.

## 2. Initialize tables

Open the TiDB SQL editor and run `database/schema.sql` from this repository. The SQL creates the BOTGACH tables, including durable signal inbox, paper-copy queue and market snapshot history.

## 3. Configure backend environment

Set these environment variables in the backend host's secret/environment settings:

```env
DB_ENABLED=true
DB_HOST=<TiDB host>
DB_PORT=4000
DB_USER=<database username>
DB_PASSWORD=<database password>
DB_NAME=botgach
DB_POOL_SIZE=5
DB_SSL=true
```

Use the exact port and database connection details shown by TiDB; do not assume the sample port if the dashboard shows a different one.

## 4. Build and run API

```sh
docker build -t botgach-api .
docker run --rm -p 5000:5000 --env-file .env botgach-api
```

Production environment:
- `NODE_ENV=production`
- `PORT` (platform-provided port is supported)
- `API_KEY` (generate a strong, unique API key; never reuse an AI provider key)
- `CORS_ORIGIN` (exact trusted frontend origin, not `*`)
- `OPENAI_API_KEY` (optional; enables OpenAI features)
- `GEMINI_API_KEY` (optional; enables Gemini)

The container health check calls `/api/health`. Build the terminal separately with `VITE_BOTGACH_API` set to the deployed API origin.

Security: never put a long-lived `API_KEY` in a `VITE_*` variable; Vite variables are embedded in public browser assets. A public terminal needs a server-side proxy/session layer before using `API_KEY` from a browser. Use a private test deployment until that is implemented.

## Persistence status

The API now optionally persists copied signals, paper-copy queue entries and market snapshot history when `DB_ENABLED=true`. It reloads those records at startup. The default is still `DB_ENABLED=false`; configure a database and run the schema before expecting durable storage. AI drafts and some other analysis state remain in memory. No live order execution is implemented or enabled.
