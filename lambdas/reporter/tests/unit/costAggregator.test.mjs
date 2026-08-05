import { describe, it, expect, vi } from 'vitest';
import { getCostsByPeriod, aggregateFromDynamoDB } from '../../src/costAggregator.mjs';

describe('costAggregator', () => {
  describe('getCostsByPeriod', () => {
    it('should aggregate Cost Explorer results by environment and service', async () => {
      const mockCeClient = {
        send: vi.fn().mockResolvedValue({
          ResultsByTime: [
            {
              Groups: [
                {
                  Keys: ['Amazon EC2', 'Environment$production'],
                  Metrics: { UnblendedCost: { Amount: '10.50' } },
                },
                {
                  Keys: ['Amazon DynamoDB', 'Environment$dev'],
                  Metrics: { UnblendedCost: { Amount: '2.30' } },
                },
                {
                  Keys: ['Amazon EC2', 'Environment$dev'],
                  Metrics: { UnblendedCost: { Amount: '5.20' } },
                },
              ],
            },
          ],
        }),
      };

      const result = await getCostsByPeriod(mockCeClient, '2024-01-01', '2024-02-01');

      expect(result.total).toBe(18.00);
      expect(result.period).toBe('2024-01');
      expect(result.byEnvironment).toEqual({
        production: 10.50,
        dev: 7.50,
      });
      expect(result.byService).toEqual({
        'Amazon EC2': 15.70,
        'Amazon DynamoDB': 2.30,
      });
    });

    it('should handle empty results', async () => {
      const mockCeClient = {
        send: vi.fn().mockResolvedValue({ ResultsByTime: [] }),
      };

      const result = await getCostsByPeriod(mockCeClient, '2024-01-01', '2024-02-01');

      expect(result.total).toBe(0);
      expect(result.byEnvironment).toEqual({});
      expect(result.byService).toEqual({});
      expect(result.period).toBe('2024-01');
    });
  });

  describe('aggregateFromDynamoDB', () => {
    it('should aggregate DynamoDB items by environment and service', async () => {
      const mockDocClient = {
        send: vi.fn().mockResolvedValue({
          Items: [
            { amount: 5.00, environment: 'production', service: 'ecs' },
            { amount: 3.50, environment: 'dev', service: 'ecs' },
            { amount: 1.20, environment: 'production', service: 'dynamodb' },
          ],
        }),
      };

      const result = await aggregateFromDynamoDB(mockDocClient, '2024-01');

      expect(result.total).toBe(9.70);
      expect(result.period).toBe('2024-01');
      expect(result.byEnvironment).toEqual({
        production: 6.20,
        dev: 3.50,
      });
      expect(result.byService).toEqual({
        ecs: 8.50,
        dynamodb: 1.20,
      });
    });

    it('should handle empty DynamoDB results', async () => {
      const mockDocClient = {
        send: vi.fn().mockResolvedValue({ Items: [] }),
      };

      const result = await aggregateFromDynamoDB(mockDocClient, '2024-02');

      expect(result.total).toBe(0);
      expect(result.byEnvironment).toEqual({});
      expect(result.byService).toEqual({});
      expect(result.period).toBe('2024-02');
    });
  });
});
