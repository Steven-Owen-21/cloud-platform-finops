import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { handler, getPreviousMonthRange } from '../../src/index.mjs';

describe('index (handler)', () => {
  describe('getPreviousMonthRange', () => {
    it('should return January when current date is February', () => {
      const result = getPreviousMonthRange(new Date('2024-02-15T10:00:00Z'));
      expect(result.startDate).toBe('2024-01-01');
      expect(result.endDate).toBe('2024-02-01');
      expect(result.period).toBe('2024-01');
    });

    it('should return December of previous year when current date is January', () => {
      const result = getPreviousMonthRange(new Date('2024-01-05T10:00:00Z'));
      expect(result.startDate).toBe('2023-12-01');
      expect(result.endDate).toBe('2024-01-01');
      expect(result.period).toBe('2023-12');
    });

    it('should handle mid-year correctly', () => {
      const result = getPreviousMonthRange(new Date('2024-07-01T00:00:00Z'));
      expect(result.startDate).toBe('2024-06-01');
      expect(result.endDate).toBe('2024-07-01');
      expect(result.period).toBe('2024-06');
    });
  });

  describe('handler', () => {
    let originalEnv;

    beforeEach(() => {
      originalEnv = { ...process.env };
      process.env.SNS_TOPIC_ARN = 'arn:aws:sns:eu-west-2:123456789:cost-reports';
      process.env.SLACK_WEBHOOK_URL = 'https://hooks.slack.com/services/test';
    });

    afterEach(() => {
      process.env = originalEnv;
    });

    it('should use Cost Explorer and deliver to both channels', async () => {
      const deps = {
        ceClient: {
          send: vi.fn().mockResolvedValue({
            ResultsByTime: [{
              Groups: [{
                Keys: ['Amazon EC2', 'Environment$production'],
                Metrics: { UnblendedCost: { Amount: '12.50' } },
              }],
            }],
          }),
        },
        snsClient: {
          send: vi.fn().mockResolvedValue({ MessageId: 'msg-1' }),
        },
        docClient: {
          send: vi.fn(),
        },
      };

      // Mock fetch for Slack
      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve('ok') });

      const result = await handler({}, {}, deps);

      expect(result.total).toBe(12.50);
      expect(result.deliveredTo).toContain('sns');
      expect(result.deliveredTo).toContain('slack');
      expect(result.period).toBeDefined();

      globalThis.fetch = originalFetch;
    });

    it('should fall back to DynamoDB when Cost Explorer fails', async () => {
      const deps = {
        ceClient: {
          send: vi.fn().mockRejectedValue(new Error('Access Denied')),
        },
        snsClient: {
          send: vi.fn().mockResolvedValue({ MessageId: 'msg-2' }),
        },
        docClient: {
          send: vi.fn().mockResolvedValue({
            Items: [
              { amount: 8.00, environment: 'dev', service: 'ecs' },
            ],
          }),
        },
      };

      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve('ok') });

      const result = await handler({}, {}, deps);

      expect(result.total).toBe(8.00);
      expect(result.deliveredTo).toContain('sns');
      expect(result.deliveredTo).toContain('slack');

      globalThis.fetch = originalFetch;
    });

    it('should log error but not throw when SNS delivery fails', async () => {
      const deps = {
        ceClient: {
          send: vi.fn().mockResolvedValue({
            ResultsByTime: [{
              Groups: [{
                Keys: ['Amazon EC2', 'Environment$dev'],
                Metrics: { UnblendedCost: { Amount: '5.00' } },
              }],
            }],
          }),
        },
        snsClient: {
          send: vi.fn().mockRejectedValue(new Error('SNS unavailable')),
        },
        docClient: {
          send: vi.fn(),
        },
      };

      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve('ok') });

      const result = await handler({}, {}, deps);

      expect(result.total).toBe(5.00);
      expect(result.deliveredTo).not.toContain('sns');
      expect(result.deliveredTo).toContain('slack');

      globalThis.fetch = originalFetch;
    });

    it('should log error but not throw when Slack delivery fails', async () => {
      const deps = {
        ceClient: {
          send: vi.fn().mockResolvedValue({
            ResultsByTime: [{
              Groups: [{
                Keys: ['Amazon EC2', 'Environment$production'],
                Metrics: { UnblendedCost: { Amount: '3.00' } },
              }],
            }],
          }),
        },
        snsClient: {
          send: vi.fn().mockResolvedValue({ MessageId: 'msg-3' }),
        },
        docClient: {
          send: vi.fn(),
        },
      };

      const originalFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        text: () => Promise.resolve('server error'),
      });

      const result = await handler({}, {}, deps);

      expect(result.total).toBe(3.00);
      expect(result.deliveredTo).toContain('sns');
      expect(result.deliveredTo).not.toContain('slack');

      globalThis.fetch = originalFetch;
    });

    it('should throw when both Cost Explorer and DynamoDB fail', async () => {
      const deps = {
        ceClient: {
          send: vi.fn().mockRejectedValue(new Error('CE failed')),
        },
        snsClient: {
          send: vi.fn(),
        },
        docClient: {
          send: vi.fn().mockRejectedValue(new Error('DDB failed')),
        },
      };

      await expect(handler({}, {}, deps)).rejects.toThrow('Unable to retrieve cost data');
    });
  });
});
