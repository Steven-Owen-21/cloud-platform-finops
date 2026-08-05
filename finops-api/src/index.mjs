import { fileURLToPath } from 'url';
import { resolve } from 'path';
import express from 'express';
import config from './utils/config.mjs';
import logger from './utils/logger.mjs';
import requestLogger from './middleware/logging.mjs';
import errorHandler from './middleware/errorHandler.mjs';
import healthRouter from './routes/health.mjs';
import costsRouter from './routes/costs.mjs';
import resourcesRouter from './routes/resources.mjs';
import recommendationsRouter from './routes/recommendations.mjs';

const app = express();

// Core middleware
app.use(express.json());

// CORS headers
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, X-Request-Id');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

// Request logging with requestId generation
app.use(requestLogger);

// Basic root redirect
app.get('/', (req, res) => {
  res.redirect(301, '/health');
});

// API routes
app.use('/health', healthRouter);
app.use('/costs', costsRouter);
app.use('/resources', resourcesRouter);
app.use('/recommendations', recommendationsRouter);

// Global error handler (must be registered last)
app.use(errorHandler);

// Only start the server if this file is the main module (allows supertest imports)
const currentFile = fileURLToPath(import.meta.url);
const entryFile = process.argv[1] ? resolve(process.argv[1]) : null;

if (entryFile && currentFile === entryFile) {
  app.listen(config.port, () => {
    logger.info({ port: config.port, env: config.nodeEnv }, `FinOps API listening on port ${config.port}`);
  });
}

export default app;
