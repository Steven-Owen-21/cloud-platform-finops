import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';
import errorHandler, { AppError } from '../../src/middleware/errorHandler.mjs';
import requestLogger from '../../src/middleware/logging.mjs';

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use(requestLogger);

  // Route that throws an AppError (known error)
  app.get('/known-error', (req, res, next) => {
    next(new AppError(400, 'VALIDATION_ERROR', 'Invalid period format', { field: 'period' }));
  });

  // Route that throws an AppError without details
  app.get('/known-error-no-details', (req, res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Resource not found'));
  });

  // Route that throws an unexpected error
  app.get('/unknown-error', (req, res, next) => {
    next(new Error('Something exploded internally'));
  });

  app.use(errorHandler);
  return app;
}

describe('Error Handler Middleware', () => {
  const app = createTestApp();

  describe('Known errors (AppError)', () => {
    it('should return structured error with correct status code', async () => {
      const res = await request(app).get('/known-error');
      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid period format',
          details: { field: 'period' }
        }
      });
    });

    it('should omit details field when not provided', async () => {
      const res = await request(app).get('/known-error-no-details');
      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        error: {
          code: 'NOT_FOUND',
          message: 'Resource not found'
        }
      });
      expect(res.body.error.details).toBeUndefined();
    });
  });

  describe('Unknown errors', () => {
    it('should return 500 with INTERNAL_ERROR and no stack trace', async () => {
      const res = await request(app).get('/unknown-error');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'An unexpected error occurred'
        }
      });
      // Must not leak internal error details
      expect(JSON.stringify(res.body)).not.toContain('exploded');
      expect(JSON.stringify(res.body)).not.toContain('stack');
    });
  });
});
