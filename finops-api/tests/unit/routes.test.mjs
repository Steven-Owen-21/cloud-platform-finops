import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

// Mock the DynamoDB client before importing the app
vi.mock('../../src/data/dynamoClient.mjs', () => ({
  queryItems: vi.fn(),
  getItem: vi.fn(),
  putItem: vi.fn(),
  createClient: vi.fn(),
  isThrottlingError: vi.fn(),
  isConnectionError: vi.fn(),
  executeWithRetry: vi.fn()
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

const { queryItems } = await import('../../src/data/dynamoClient.mjs');
const { default: app } = await import('../../src/index.mjs');

describe('GET /health', () => {
  it('returns healthy status with version and uptime', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.version).toBe('1.0.0');
    expect(typeof res.body.uptime).toBe('number');
    expect(res.body.uptime).toBeGreaterThanOrEqual(0);
    expect(res.body.timestamp).toBeDefined();
    // timestamp should be ISO 8601
    expect(() => new Date(res.body.timestamp)).not.toThrow();
  });
});

describe('GET /costs/summary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns aggregated cost data for a valid period', async () => {
    queryItems.mockResolvedValue([
      { amount: 3.20, environment: 'dev', service: 'ecs' },
      { amount: 4.10, environment: 'staging', service: 'ecs' },
      { amount: 5.20, environment: 'production', service: 'alb' }
    ]);

    const res = await request(app).get('/costs/summary?period=2024-01');

    expect(res.status).toBe(200);
    expect(res.body.period).toBe('2024-01');
    expect(res.body.total).toBeCloseTo(12.50);
    expect(res.body.currency).toBe('GBP');
    expect(res.body.byEnvironment.dev).toBeCloseTo(3.20);
    expect(res.body.byEnvironment.staging).toBeCloseTo(4.10);
    expect(res.body.byEnvironment.production).toBeCloseTo(5.20);
    expect(res.body.byService.ecs).toBeCloseTo(7.30);
    expect(res.body.byService.alb).toBeCloseTo(5.20);
  });

  it('returns zeros when no data exists for the period', async () => {
    queryItems.mockResolvedValue([]);

    const res = await request(app).get('/costs/summary?period=2024-06');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect(res.body.byEnvironment).toEqual({});
    expect(res.body.byService).toEqual({});
  });

  it('defaults to current month when period is not provided', async () => {
    queryItems.mockResolvedValue([]);

    const res = await request(app).get('/costs/summary');

    expect(res.status).toBe(200);
    const now = new Date();
    const expectedPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    expect(res.body.period).toBe(expectedPeriod);
  });

  it('returns 400 for invalid period format', async () => {
    const res = await request(app).get('/costs/summary?period=2024-1');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe('Invalid period format. Expected YYYY-MM.');
    expect(res.body.error.details.field).toBe('period');
    expect(res.body.error.details.received).toBe('2024-1');
  });

  it('returns 400 for invalid month values', async () => {
    const res = await request(app).get('/costs/summary?period=2024-13');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for completely invalid period', async () => {
    const res = await request(app).get('/costs/summary?period=foobar');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /resources/idle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns latest scan results', async () => {
    queryItems.mockResolvedValue([
      {
        resources: [
          {
            resourceId: 'vol-0123456789abcdef0',
            resourceType: 'ebs-volume',
            region: 'eu-west-2',
            estimatedMonthlyCost: 2.40,
            reason: 'Unattached for 30+ days'
          }
        ],
        totalEstimatedCost: 2.40,
        scanTimestamp: '2024-01-15T08:00:00Z'
      }
    ]);

    const res = await request(app).get('/resources/idle');

    expect(res.status).toBe(200);
    expect(res.body.resources).toHaveLength(1);
    expect(res.body.resources[0].resourceId).toBe('vol-0123456789abcdef0');
    expect(res.body.totalEstimatedMonthlyCost).toBe(2.40);
    expect(res.body.scanTimestamp).toBe('2024-01-15T08:00:00Z');
  });

  it('returns empty resources when no scans exist', async () => {
    queryItems.mockResolvedValue([]);

    const res = await request(app).get('/resources/idle');

    expect(res.status).toBe(200);
    expect(res.body.resources).toEqual([]);
    expect(res.body.totalEstimatedMonthlyCost).toBe(0);
    expect(res.body.scanTimestamp).toBeNull();
  });
});

describe('GET /recommendations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns recommendations with total potential savings', async () => {
    queryItems.mockResolvedValue([
      {
        type: 'scheduling',
        resourceId: 'ecs-service/finops-api-dev',
        resourceType: 'ecs-service',
        action: 'Scale to 0 outside business hours',
        estimatedMonthlySavings: 8.50,
        confidence: 'high',
        createdAt: '2024-01-15T10:00:00Z'
      },
      {
        type: 'rightsizing',
        resourceId: 'i-0abc123',
        resourceType: 'ec2-instance',
        action: 'Downgrade to t3.small',
        estimatedMonthlySavings: 4.00,
        confidence: 'medium',
        createdAt: '2024-01-14T10:00:00Z'
      }
    ]);

    const res = await request(app).get('/recommendations');

    expect(res.status).toBe(200);
    expect(res.body.recommendations).toHaveLength(2);
    expect(res.body.totalPotentialSavings).toBeCloseTo(12.50);
    expect(res.body.generatedAt).toBe('2024-01-15T10:00:00Z');
  });

  it('returns empty array when no recommendations exist', async () => {
    queryItems.mockResolvedValue([]);

    const res = await request(app).get('/recommendations');

    expect(res.status).toBe(200);
    expect(res.body.recommendations).toEqual([]);
    expect(res.body.totalPotentialSavings).toBe(0);
    expect(res.body.generatedAt).toBeNull();
  });
});


describe('DynamoDB connection failure', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 503 SERVICE_UNAVAILABLE when DynamoDB is unreachable on /costs/summary', async () => {
    const { AppError } = await import('../../src/middleware/errorHandler.mjs');
    queryItems.mockRejectedValue(
      new AppError(503, 'SERVICE_UNAVAILABLE', 'Database service is currently unavailable')
    );

    const res = await request(app).get('/costs/summary?period=2024-01');

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(res.body.error.message).toBe('Database service is currently unavailable');
  });

  it('returns 503 SERVICE_UNAVAILABLE when DynamoDB is unreachable on /resources/idle', async () => {
    const { AppError } = await import('../../src/middleware/errorHandler.mjs');
    queryItems.mockRejectedValue(
      new AppError(503, 'SERVICE_UNAVAILABLE', 'Database service is currently unavailable')
    );

    const res = await request(app).get('/resources/idle');

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(res.body.error.message).toBe('Database service is currently unavailable');
  });

  it('returns 503 SERVICE_UNAVAILABLE when DynamoDB is unreachable on /recommendations', async () => {
    const { AppError } = await import('../../src/middleware/errorHandler.mjs');
    queryItems.mockRejectedValue(
      new AppError(503, 'SERVICE_UNAVAILABLE', 'Database service is currently unavailable')
    );

    const res = await request(app).get('/recommendations');

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(res.body.error.message).toBe('Database service is currently unavailable');
  });
});

describe('Validation rejects invalid inputs', () => {
  it('returns 400 for an empty period parameter', async () => {
    // An explicitly empty period string (not absent — absent defaults to current month)
    const res = await request(app).get('/costs/summary?period=');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for period with wrong separator format', async () => {
    const res = await request(app).get('/costs/summary?period=2024/01');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.field).toBe('period');
    expect(res.body.error.details.received).toBe('2024/01');
  });

  it('returns 400 for period with month 00', async () => {
    const res = await request(app).get('/costs/summary?period=2024-00');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('404 Not Found', () => {
  it('returns 404 for a non-existent route', async () => {
    const res = await request(app).get('/nonexistent');

    expect(res.status).toBe(404);
  });
});
