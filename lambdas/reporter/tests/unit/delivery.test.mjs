import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { publishToSNS, sendToSlack } from '../../src/delivery.mjs';

describe('delivery', () => {
  describe('publishToSNS', () => {
    it('should publish report to the specified SNS topic', async () => {
      const mockSnsClient = {
        send: vi.fn().mockResolvedValue({ MessageId: 'msg-123' }),
      };

      const result = await publishToSNS(
        mockSnsClient,
        'arn:aws:sns:eu-west-2:123456789:cost-reports',
        'Test report content'
      );

      expect(result.messageId).toBe('msg-123');
      expect(mockSnsClient.send).toHaveBeenCalledOnce();

      const command = mockSnsClient.send.mock.calls[0][0];
      expect(command.input.TopicArn).toBe('arn:aws:sns:eu-west-2:123456789:cost-reports');
      expect(command.input.Subject).toBe('FinOps Monthly Cost Report');
      expect(command.input.Message).toBe('Test report content');
    });
  });

  describe('sendToSlack', () => {
    let originalFetch;

    beforeEach(() => {
      originalFetch = globalThis.fetch;
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('should POST to the webhook URL with the report payload', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve('ok'),
      });

      const slackReport = { blocks: [{ type: 'header', text: { type: 'plain_text', text: 'Test' } }] };
      const result = await sendToSlack('https://hooks.slack.com/services/test', slackReport);

      expect(result.ok).toBe(true);
      expect(globalThis.fetch).toHaveBeenCalledWith(
        'https://hooks.slack.com/services/test',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(slackReport),
        }
      );
    });

    it('should throw when the webhook returns an error', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        text: () => Promise.resolve('invalid_token'),
      });

      await expect(
        sendToSlack('https://hooks.slack.com/services/bad', { blocks: [] })
      ).rejects.toThrow('Slack webhook failed (403): invalid_token');
    });
  });
});
