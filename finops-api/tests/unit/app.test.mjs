import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

// Mock the DynamoDB client so routes don't hit real DynamoDB
vi.mock('../../src/data/dynamoClient.mjs', () => ({
  queryItems: vi.fn().mockResolvedValue([]),
  getItem: vi.fn(),
  putItem: vi.fn()
}));

// Mock pino-http to avoid complex internal pino symbol issues in tests
vi.mock('pino-http', () => ({
  default: () => (req, res, next) => {
    req.id = req.headers['x-request-id'] || 'test-request-id';
    req.log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    next();
  }
}));

// Mock pino for the logger used in errorHandler
vi.mock('pino', () => {
  const mockLogger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn(),
    fatal: vi.fn(),
    child: vi.fn(function () { return mockLogger; }),
    level: 'info'
  };
  return { default: () => mockLogger };
});

const { default: app } = await import('../../src/index.mjs');

describe('Express App Skeleton', () => {
  describe('GET /', () => {
    it('should redirect to /health', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(301);
      expect(res.headers.location).toBe('/health');
    });
  });

  describe('GET /health', () => {
    it('should return 200 with healthy status', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
    });
  });

  describe('GET /costs/summary', () => {
    it('should return 200 with cost data', async () => {
      const res = await request(app).get('/costs/summary');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('period');
      expect(res.body).toHaveProperty('total');
    });
  });

  describe('GET /resources/idle', () => {
    it('should return 200 with resource data', async () => {
      const res = await request(app).get('/resources/idle');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('resources');
    });
  });

  describe('GET /recommendations', () => {
    it('should return 200 with recommendations', async () => {
      const res = await request(app).get('/recommendations');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('recommendations');
    });
  });

  describe('CORS', () => {
    it('should set CORS headers on responses', async () => {
      const res = await request(app).get('/health');
      expect(res.headers['access-control-allow-origin']).toBe('*');
      expect(res.headers['access-control-allow-methods']).toContain('GET');
    });

    it('should handle OPTIONS preflight requests', async () => {
      const res = await request(app).options('/health');
      expect(res.status).toBe(204);
    });
  });

  describe('Request ID', () => {
    it('should accept X-Request-Id from client', async () => {
      const res = await request(app)
        .get('/health')
        .set('X-Request-Id', 'test-request-id-123');
      // Routes are implemented, so we should get a successful response
      expect(res.status).toBe(200);
    });
  });

  describe('JSON body parsing', () => {
    it('should parse JSON request bodies', async () => {
      // POST to a non-existent route to test body parsing works
      const res = await request(app)
        .post('/nonexistent')
        .send({ test: 'data' })
        .set('Content-Type', 'application/json');
      // Should get a 404 (no route), not a body parsing error
      expect(res.status).toBe(404);
    });
  });
});
