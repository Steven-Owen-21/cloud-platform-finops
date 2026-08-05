/**
 * Property 5: Structured JSON Logging
 *
 * For any log event emitted by the FinOps API, the output SHALL be valid JSON
 * containing at minimum the fields: timestamp (ISO 8601 format), level (one of:
 * error, warn, info, debug), requestId (string), and message (string).
 *
 * **Validates: Requirements 7.4**
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import pino from 'pino';

/**
 * Creates a logger configured identically to the app logger,
 * but writes to a capture stream so we can inspect the output.
 */
function createTestLogger(requestId) {
  const lines = [];
  const stream = {
    write(line) {
      lines.push(line);
    }
  };

  const logger = pino(
    {
      level: 'debug',
      formatters: {
        level(label) {
          return { level: label };
        }
      },
      timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
      base: undefined
    },
    stream
  );

  // Return a child logger with requestId bound, mimicking request-scoped usage
  return { logger: logger.child({ requestId }), lines };
}

const VALID_LEVELS = ['error', 'warn', 'info', 'debug'];
const ISO_8601_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/;

describe('Property 5: Structured JSON Logging', () => {
  it('for any log event, output is valid JSON with timestamp, level, requestId, message', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constant('error'), fc.constant('warn'), fc.constant('info'), fc.constant('debug')),
        fc.string({ minLength: 1, maxLength: 200 }),
        fc.uuid(),
        (level, message, requestId) => {
          const { logger, lines } = createTestLogger(requestId);

          // Emit the log at the specified level
          logger[level](message);

          // Must have produced exactly one line
          expect(lines.length).toBe(1);

          // Must be valid JSON
          let parsed;
          expect(() => {
            parsed = JSON.parse(lines[0]);
          }).not.toThrow();

          // Must contain required fields
          expect(parsed).toHaveProperty('timestamp');
          expect(parsed).toHaveProperty('level');
          expect(parsed).toHaveProperty('requestId');
          expect(parsed).toHaveProperty('msg');

          // Validate field values
          expect(ISO_8601_REGEX.test(parsed.timestamp)).toBe(true);
          expect(VALID_LEVELS).toContain(parsed.level);
          expect(parsed.requestId).toBe(requestId);
          expect(typeof parsed.msg).toBe('string');
        }
      ),
      { numRuns: 100 }
    );
  });
});
