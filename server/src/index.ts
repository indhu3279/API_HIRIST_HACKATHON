import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import express from 'express';
import { featureRouters } from './features.js';
import { getHiristCallStats } from './hirist/client.js';
import { ApiError, handleError, identifyRequest, sendData } from './http.js';
import { getProviderActivity } from './provider-activity.js';
import { profileRouter } from './routes/profile.js';
import { skillMarketRouter } from './routes/skills-market.js';

config({ path: ['server/.env', '.env'], quiet: true });

const app = express();
app.disable('x-powered-by');
app.use('/api', identifyRequest, express.json({ limit: '150kb' }));
app.get('/api/health', (_req, res) => sendData(res, { status: 'ok' }));
app.get('/api/hirist/stats', (_req, res) => sendData(res, getHiristCallStats()));
app.get('/api/activity', (_req, res) => sendData(res, getProviderActivity()));
app.use(profileRouter, skillMarketRouter, ...featureRouters);
app.use('/api', (_req, _res, next) => {
  next(new ApiError(404, 'ROUTE_UNAVAILABLE', 'This feature is not available yet.'));
});

const clientDir = resolve('dist/client');
if (existsSync(clientDir)) {
  app.use(express.static(clientDir));
  app.get('/{*path}', (_req, res) => res.sendFile(resolve(clientDir, 'index.html')));
}
app.use(handleError);

const port = Number(process.env.PORT ?? '3001');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a number between 1 and 65535.');
}
const host = process.env.RENDER === 'true' ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Switch Radar API listening on http://${host}:${port}`);
});
