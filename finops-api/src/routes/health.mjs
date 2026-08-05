import { Router } from 'express';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const pkg = require('../../package.json');

const router = Router();
const startTime = Date.now();

/**
 * GET /health
 * Returns service health status, version, uptime, and current timestamp.
 * No DynamoDB call — this is a lightweight liveness/readiness probe.
 */
router.get('/', (req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

  res.status(200).json({
    status: 'healthy',
    version: pkg.version,
    uptime: uptimeSeconds,
    timestamp: new Date().toISOString()
  });
});

export default router;
