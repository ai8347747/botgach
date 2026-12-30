import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { WebSocketServer } from 'ws';
import { marketRouter } from './routes/market.js';
import { copyRouter } from './routes/copy.js';
import { indicatorRouter } from './routes/indicators.js';
import { aiRouter } from './routes/ai.js';
import { createBinanceStream } from './services/stream.js';
import { initializeCopyEngine, startAutoSync } from './services/copyEngine.js';
import { startMarketScanner, initializeMarketScanner, getScannerState, getScannerSignals, runScannerCycle } from './services/marketScanner.js';
import { initializeDatabase, getDatabaseState } from './services/database.js';

const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT || 5000);

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '32kb' }));

// Public market-data endpoints are read-only and globally rate-limited.
// Signal ingestion, paper-copy, AI and indicator operations remain API-key protected.
app.use(rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  limit: Number(process.env.RATE_LIMIT_MAX || 120),
  standardHeaders: 'draft-7',
  legacyHeaders: false
}));
app.use((req, res, next) => {
  const key = process.env.API_KEY;
  const isPublicMarketRead = req.method === 'GET' && req.path.startsWith('/api/market/');
  if (!key || req.path === '/api/health' || isPublicMarketRead) return next();
  if (req.get('x-api-key') !== key) {
    return res.status(401).json({ success: false, error: 'Valid x-api-key required' });
  }
  next();
});

app.get('/api/health', (_req, res) => res.json({
  success: true,
  service: 'BOTGACH API',
  status: 'ok',
  timestamp: new Date().toISOString(),
  database: getDatabaseState(),
  autoExecution: false
}));
app.use('/api/market', marketRouter);
app.get('/api/scanner/status', (_req, res) => res.json({ success: true, data: getScannerState() }));
app.get('/api/scanner/signals', (req, res) => { const limit = Math.min(500, Math.max(1, Number(req.query.limit || 100))); res.json({ success: true, data: getScannerSignals().slice(0, limit), liveExecution: false }); });
app.post('/api/scanner/scan-now', async (_req, res, next) => { try { res.json({ success: true, data: await runScannerCycle(), liveExecution: false }); } catch (error) { next(error); } });
app.use('/api/copy', copyRouter);
app.use('/api/indicators', indicatorRouter);
app.use('/api/ai', aiRouter);
app.get('/api/stream/info', (_req, res) => res.json({
  success: true,
  websocket: '/ws/market?symbol=btcusdt',
  provider: 'Binance public stream'
}));
app.use((req, res) => res.status(404).json({ success: false, error: 'Route not found' }));
app.use((err, _req, res, _next) => res.status(err.response?.status || err.status || 500).json({
  success: false,
  error: err.message || 'Internal server error'
}));

const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  if (!req.url?.startsWith('/ws/market')) return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
wss.on('connection', (client, req) => {
  const url = new URL(req.url, 'http://localhost');
  const symbol = (url.searchParams.get('symbol') || 'btcusdt').toLowerCase();
  if (!/^[a-z0-9]{5,20}$/.test(symbol)) return client.close(1008, 'Invalid symbol');
  const upstream = createBinanceStream(symbol);
  upstream.on('message', data => {
    if (client.readyState === 1) client.send(data.toString());
  });
  upstream.on('error', () => client.close(1011, 'Upstream stream error'));
  client.on('close', () => upstream.close());
});

server.listen(port, async () => {
  try {
    if (getDatabaseState().enabled) {
      await initializeDatabase();
      await initializeCopyEngine();
      await initializeMarketScanner();
      console.log('BOTGACH MySQL persistence connected');
    }
  } catch (error) {
    console.error('BOTGACH database initialization failed:', error.message);
  }
  startAutoSync();
  startMarketScanner();
  console.log('BOTGACH API listening on :' + port);
});
