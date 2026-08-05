import { describe, it, expect, vi } from 'vitest';
import { formatScanResults, publishToSNS } from '../../src/notifier.mjs';

describe('notifier', () => {
  describe('formatScanResults', () => {
    it('formats multiple resources with costs', () => {
      const resources = [
        { resourceId: 'vol-123', resourceType: 'ebs-volume', estimatedMonthlyCost: 5.0, reason: 'Unattached' },
        { resourceId: 'eipalloc-456', resourceType: 'elastic-ip', estimatedMonthlyCost: 3.65, reason: 'Unused' }
      ];

      const result = formatScanResults(resources);

      expect(result).toContain('vol-123');
      expect(result).toContain('ebs-volume');
      expect(result).toContain('$5.00');
      expect(result).toContain('eipalloc-456');
      expect(result).toContain('elastic-ip');
      expect(result).toContain('$3.65');
      expect(result).toContain('$8.65'); // total
    });

    it('returns no-orphan message for empty array', () => {
      const result = formatScanResults([]);
      expect(result).toContain('No orphaned resources');
    });

    it('returns no-orphan message for null/undefined', () => {
      expect(formatScanResults(null)).toContain('No orphaned resources');
      expect(formatScanResults(undefined)).toContain('No orphaned resources');
    });
  });

  describe('publishToSNS', () => {
    it('publishes message to the specified topic', async () => {
      const snsClient = {
        send: vi.fn().mockResolvedValue({ MessageId: 'msg-001' })
      };

      const result = await publishToSNS(snsClient, 'arn:aws:sns:eu-west-2:123:topic', 'Test message');

      expect(snsClient.send).toHaveBeenCalledOnce();
      expect(result).toEqual({ MessageId: 'msg-001' });

      const command = snsClient.send.mock.calls[0][0];
      expect(command.input.TopicArn).toBe('arn:aws:sns:eu-west-2:123:topic');
      expect(command.input.Message).toBe('Test message');
    });
  });
});
