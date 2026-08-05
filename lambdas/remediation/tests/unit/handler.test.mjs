/**
 * Unit tests for Remediation Lambda handler.
 *
 * Tests cover:
 * - Scale-down: sets desired count to 0 for non-prod services
 * - Scale-up: restores configured desired count from SSM
 * - No-op: completes successfully when no services found
 * - Error handling: graceful degradation when ECS API fails
 *
 * Validates: Requirements 9.3, 9.4, 9.9
 */

import { describe, it, expect, vi } from 'vitest';
import { handler } from '../../src/index.mjs';

/**
 * Creates a mock ECS manager with configurable behaviour.
 */
function createMockEcsManager(overrides = {}) {
  return {
    listNonProdServices: vi.fn().mockResolvedValue([]),
    scaleService: vi.fn().mockResolvedValue(undefined),
    getDesiredCountFromSSM: vi.fn().mockResolvedValue(1),
    ...overrides,
  };
}

const mockContext = { awsRequestId: 'test-request-abc123' };
const TEST_CLUSTER = 'arn:aws:ecs:eu-west-2:123456789012:cluster/test-cluster';

describe('Remediation Lambda handler', () => {
  describe('scale-down action', () => {
    it('sets desired count to 0 for all non-prod services', async () => {
      const services = [
        { serviceName: 'finops-api-dev', desiredCount: 2 },
        { serviceName: 'finops-api-staging', desiredCount: 3 },
      ];
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue(services),
      });

      const result = await handler(
        { action: 'scale-down' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      expect(result.scaledServices).toHaveLength(2);
      expect(result.scaledServices[0]).toEqual({
        serviceName: 'finops-api-dev',
        previousCount: 2,
        newCount: 0,
      });
      expect(result.scaledServices[1]).toEqual({
        serviceName: 'finops-api-staging',
        previousCount: 3,
        newCount: 0,
      });

      // Verify ECS updateService was called with desiredCount=0
      expect(ecsManager.scaleService).toHaveBeenCalledTimes(2);
      expect(ecsManager.scaleService).toHaveBeenCalledWith(TEST_CLUSTER, 'finops-api-dev', 0);
      expect(ecsManager.scaleService).toHaveBeenCalledWith(TEST_CLUSTER, 'finops-api-staging', 0);
    });

    it('skips services already at desired count 0', async () => {
      const services = [
        { serviceName: 'finops-api-dev', desiredCount: 0 },
        { serviceName: 'finops-api-staging', desiredCount: 1 },
      ];
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue(services),
      });

      const result = await handler(
        { action: 'scale-down' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      expect(result.scaledServices).toHaveLength(1);
      expect(result.scaledServices[0].serviceName).toBe('finops-api-staging');
      expect(ecsManager.scaleService).toHaveBeenCalledTimes(1);
      expect(ecsManager.scaleService).toHaveBeenCalledWith(TEST_CLUSTER, 'finops-api-staging', 0);
    });
  });

  describe('scale-up action', () => {
    it('restores configured desired count from SSM for each service', async () => {
      const services = [
        { serviceName: 'finops-api-dev', desiredCount: 0 },
        { serviceName: 'finops-api-staging', desiredCount: 0 },
      ];
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue(services),
        getDesiredCountFromSSM: vi.fn().mockImplementation((serviceName) => {
          const values = {
            'finops-api-dev': 2,
            'finops-api-staging': 3,
          };
          return Promise.resolve(values[serviceName]);
        }),
      });

      const result = await handler(
        { action: 'scale-up' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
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

      // Verify SSM was queried for each service
      expect(ecsManager.getDesiredCountFromSSM).toHaveBeenCalledWith('finops-api-dev');
      expect(ecsManager.getDesiredCountFromSSM).toHaveBeenCalledWith('finops-api-staging');

      // Verify ECS updateService was called with restored counts
      expect(ecsManager.scaleService).toHaveBeenCalledWith(TEST_CLUSTER, 'finops-api-dev', 2);
      expect(ecsManager.scaleService).toHaveBeenCalledWith(TEST_CLUSTER, 'finops-api-staging', 3);
    });

    it('skips services already at their configured count', async () => {
      const services = [
        { serviceName: 'finops-api-dev', desiredCount: 2 },
      ];
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue(services),
        getDesiredCountFromSSM: vi.fn().mockResolvedValue(2),
      });

      const result = await handler(
        { action: 'scale-up' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      expect(result.scaledServices).toHaveLength(0);
      expect(ecsManager.scaleService).not.toHaveBeenCalled();
    });
  });

  describe('no services found', () => {
    it('completes successfully with empty results when no non-prod services exist', async () => {
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue([]),
      });

      const result = await handler(
        { action: 'scale-down' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      expect(result.scaledServices).toEqual([]);
      expect(result.action).toBe('scale-down');
      expect(result.timestamp).toBeDefined();
      expect(ecsManager.scaleService).not.toHaveBeenCalled();
    });

    it('completes successfully for scale-up with no services', async () => {
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue([]),
      });

      const result = await handler(
        { action: 'scale-up' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      expect(result.scaledServices).toEqual([]);
      expect(result.action).toBe('scale-up');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('error handling - ECS API failures', () => {
    it('handles listNonProdServices failure gracefully without throwing', async () => {
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockRejectedValue(
          new Error('AccessDeniedException: User is not authorized to perform ecs:ListServices')
        ),
      });

      const result = await handler(
        { action: 'scale-down' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      // Should return gracefully with error info, not throw
      expect(result.scaledServices).toEqual([]);
      expect(result.action).toBe('scale-down');
      expect(result.error).toBe(
        'AccessDeniedException: User is not authorized to perform ecs:ListServices'
      );
    });

    it('handles scaleService failure gracefully and continues with remaining services', async () => {
      const services = [
        { serviceName: 'finops-api-dev', desiredCount: 2 },
        { serviceName: 'finops-api-staging', desiredCount: 1 },
      ];
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue(services),
        scaleService: vi.fn()
          .mockRejectedValueOnce(new Error('ServiceNotFoundException'))
          .mockResolvedValueOnce(undefined),
      });

      const result = await handler(
        { action: 'scale-down' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      // First service failed, second succeeded
      expect(result.scaledServices).toHaveLength(1);
      expect(result.scaledServices[0].serviceName).toBe('finops-api-staging');
      expect(ecsManager.scaleService).toHaveBeenCalledTimes(2);
    });

    it('handles SSM getDesiredCount failure gracefully during scale-up', async () => {
      const services = [
        { serviceName: 'finops-api-dev', desiredCount: 0 },
        { serviceName: 'finops-api-staging', desiredCount: 0 },
      ];
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue(services),
        getDesiredCountFromSSM: vi.fn()
          .mockRejectedValueOnce(new Error('ParameterNotFound'))
          .mockResolvedValueOnce(3),
      });

      const result = await handler(
        { action: 'scale-up' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      // First service failed (SSM error), second succeeded
      expect(result.scaledServices).toHaveLength(1);
      expect(result.scaledServices[0]).toEqual({
        serviceName: 'finops-api-staging',
        previousCount: 0,
        newCount: 3,
      });
    });

    it('returns empty scaledServices when all service operations fail', async () => {
      const services = [
        { serviceName: 'finops-api-dev', desiredCount: 2 },
      ];
      const ecsManager = createMockEcsManager({
        listNonProdServices: vi.fn().mockResolvedValue(services),
        scaleService: vi.fn().mockRejectedValue(new Error('ThrottlingException')),
      });

      const result = await handler(
        { action: 'scale-down' },
        mockContext,
        { ecsManager, clusterArn: TEST_CLUSTER }
      );

      expect(result.scaledServices).toEqual([]);
      expect(result.action).toBe('scale-down');
      // Handler should not throw
      expect(result.timestamp).toBeDefined();
    });
  });
});
