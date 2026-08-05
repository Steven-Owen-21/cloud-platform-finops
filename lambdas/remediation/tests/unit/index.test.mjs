import { describe, it, expect, vi } from 'vitest';
import { handler } from '../../src/index.mjs';

function createMockEcsManager(services = [], ssmValues = {}) {
  return {
    listNonProdServices: vi.fn().mockResolvedValue(services),
    scaleService: vi.fn().mockResolvedValue(undefined),
    getDesiredCountFromSSM: vi.fn().mockImplementation((serviceName) => {
      return Promise.resolve(ssmValues[serviceName] || 1);
    }),
  };
}

const mockContext = { awsRequestId: 'test-request-123' };

describe('handler', () => {
  it('throws on invalid action', async () => {
    await expect(handler({ action: 'invalid' }, mockContext))
      .rejects.toThrow("Invalid action: invalid. Expected 'scale-down' or 'scale-up'.");
  });

  it('returns empty array when no non-prod services found', async () => {
    const ecsManager = createMockEcsManager([]);

    const result = await handler(
      { action: 'scale-down' },
      mockContext,
      { ecsManager, clusterArn: 'test-cluster' }
    );

    expect(result.scaledServices).toEqual([]);
    expect(result.action).toBe('scale-down');
    expect(result.timestamp).toBeDefined();
  });

  it('scales down non-prod services to 0', async () => {
    const services = [
      { serviceName: 'finops-api-dev', desiredCount: 2 },
      { serviceName: 'finops-api-staging', desiredCount: 1 },
    ];
    const ecsManager = createMockEcsManager(services);

    const result = await handler(
      { action: 'scale-down' },
      mockContext,
      { ecsManager, clusterArn: 'test-cluster' }
    );

    expect(result.scaledServices).toHaveLength(2);
    expect(result.scaledServices[0]).toEqual({
      serviceName: 'finops-api-dev',
      previousCount: 2,
      newCount: 0,
    });
    expect(result.scaledServices[1]).toEqual({
      serviceName: 'finops-api-staging',
      previousCount: 1,
      newCount: 0,
    });
    expect(ecsManager.scaleService).toHaveBeenCalledWith('test-cluster', 'finops-api-dev', 0);
    expect(ecsManager.scaleService).toHaveBeenCalledWith('test-cluster', 'finops-api-staging', 0);
  });

  it('scales up non-prod services to configured count from SSM', async () => {
    const services = [
      { serviceName: 'finops-api-dev', desiredCount: 0 },
      { serviceName: 'finops-api-staging', desiredCount: 0 },
    ];
    const ssmValues = {
      'finops-api-dev': 2,
      'finops-api-staging': 3,
    };
    const ecsManager = createMockEcsManager(services, ssmValues);

    const result = await handler(
      { action: 'scale-up' },
      mockContext,
      { ecsManager, clusterArn: 'test-cluster' }
    );

    expect(result.scaledServices).toHaveLength(2);
    expect(result.scaledServices[0]).toEqual({
      serviceName: 'finops-api-dev',
      previousCount: 0,
      newCount: 2,
    });
    expect(result.scaledServices[1]).toEqual({
      serviceName: 'finops-api-staging',
      previousCount: 0,
      newCount: 3,
    });
    expect(ecsManager.scaleService).toHaveBeenCalledWith('test-cluster', 'finops-api-dev', 2);
    expect(ecsManager.scaleService).toHaveBeenCalledWith('test-cluster', 'finops-api-staging', 3);
  });

  it('skips services already at target count on scale-down', async () => {
    const services = [
      { serviceName: 'finops-api-dev', desiredCount: 0 }, // already at 0
      { serviceName: 'finops-api-staging', desiredCount: 1 },
    ];
    const ecsManager = createMockEcsManager(services);

    const result = await handler(
      { action: 'scale-down' },
      mockContext,
      { ecsManager, clusterArn: 'test-cluster' }
    );

    expect(result.scaledServices).toHaveLength(1);
    expect(result.scaledServices[0].serviceName).toBe('finops-api-staging');
    expect(ecsManager.scaleService).toHaveBeenCalledTimes(1);
  });

  it('skips services already at target count on scale-up', async () => {
    const services = [
      { serviceName: 'finops-api-dev', desiredCount: 2 },
    ];
    const ssmValues = { 'finops-api-dev': 2 }; // already at desired count
    const ecsManager = createMockEcsManager(services, ssmValues);

    const result = await handler(
      { action: 'scale-up' },
      mockContext,
      { ecsManager, clusterArn: 'test-cluster' }
    );

    expect(result.scaledServices).toHaveLength(0);
    expect(ecsManager.scaleService).not.toHaveBeenCalled();
  });

  it('returns correct summary structure', async () => {
    const services = [
      { serviceName: 'finops-api-dev', desiredCount: 1 },
    ];
    const ecsManager = createMockEcsManager(services);

    const result = await handler(
      { action: 'scale-down' },
      mockContext,
      { ecsManager, clusterArn: 'test-cluster' }
    );

    expect(result).toHaveProperty('scaledServices');
    expect(result).toHaveProperty('action', 'scale-down');
    expect(result).toHaveProperty('timestamp');
    expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
  });
});
