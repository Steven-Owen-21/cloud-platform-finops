import { describe, it, expect, vi } from 'vitest';
import { listNonProdServices, scaleService, getDesiredCountFromSSM, isNonProdService } from '../../src/ecsManager.mjs';

describe('ecsManager', () => {
  describe('isNonProdService', () => {
    it('returns true for service containing "dev"', () => {
      expect(isNonProdService('finops-api-dev')).toBe(true);
    });

    it('returns true for service containing "staging"', () => {
      expect(isNonProdService('finops-api-staging')).toBe(true);
    });

    it('returns true for service with mixed case "Dev"', () => {
      expect(isNonProdService('finops-api-Dev')).toBe(true);
    });

    it('returns false for production service', () => {
      expect(isNonProdService('finops-api-production')).toBe(false);
    });

    it('returns false for service named "prod"', () => {
      expect(isNonProdService('finops-api-prod')).toBe(false);
    });
  });

  describe('listNonProdServices', () => {
    it('returns only non-prod services', async () => {
      const mockEcsClient = {
        send: vi.fn()
          .mockResolvedValueOnce({
            serviceArns: [
              'arn:aws:ecs:eu-west-2:123:service/cluster/finops-api-dev',
              'arn:aws:ecs:eu-west-2:123:service/cluster/finops-api-prod',
              'arn:aws:ecs:eu-west-2:123:service/cluster/finops-api-staging',
            ],
          })
          .mockResolvedValueOnce({
            services: [
              { serviceName: 'finops-api-dev', desiredCount: 1 },
              { serviceName: 'finops-api-prod', desiredCount: 2 },
              { serviceName: 'finops-api-staging', desiredCount: 1 },
            ],
          }),
      };

      const result = await listNonProdServices(mockEcsClient, 'arn:aws:ecs:eu-west-2:123:cluster/finops-cluster');

      expect(result).toEqual([
        { serviceName: 'finops-api-dev', desiredCount: 1 },
        { serviceName: 'finops-api-staging', desiredCount: 1 },
      ]);
    });

    it('returns empty array when no services exist', async () => {
      const mockEcsClient = {
        send: vi.fn().mockResolvedValueOnce({ serviceArns: [] }),
      };

      const result = await listNonProdServices(mockEcsClient, 'arn:aws:ecs:eu-west-2:123:cluster/finops-cluster');
      expect(result).toEqual([]);
    });
  });

  describe('scaleService', () => {
    it('sends UpdateServiceCommand with correct params', async () => {
      const mockEcsClient = {
        send: vi.fn().mockResolvedValue({}),
      };

      await scaleService(mockEcsClient, 'cluster-arn', 'finops-api-dev', 0);

      expect(mockEcsClient.send).toHaveBeenCalledTimes(1);
      const command = mockEcsClient.send.mock.calls[0][0];
      expect(command.input).toEqual({
        cluster: 'cluster-arn',
        service: 'finops-api-dev',
        desiredCount: 0,
      });
    });
  });

  describe('getDesiredCountFromSSM', () => {
    it('returns parsed integer from SSM parameter', async () => {
      const mockSsmClient = {
        send: vi.fn().mockResolvedValue({
          Parameter: { Value: '2' },
        }),
      };

      const result = await getDesiredCountFromSSM(mockSsmClient, 'finops-api-dev');
      expect(result).toBe(2);

      const command = mockSsmClient.send.mock.calls[0][0];
      expect(command.input).toEqual({
        Name: '/finops/ecs/finops-api-dev/desired-count',
      });
    });
  });
});
