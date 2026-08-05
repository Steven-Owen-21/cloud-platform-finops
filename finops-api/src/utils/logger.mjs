import pino from 'pino';
import config from './config.mjs';

/**
 * Structured Pino logger outputting JSON with:
 * - timestamp (ISO 8601)
 * - level (string name)
 * - requestId (when available)
 * - message
 */
const logger = pino({
  level: config.logLevel,
  formatters: {
    level(label) {
      return { level: label };
    }
  },
  timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
  base: undefined
});

export default logger;
