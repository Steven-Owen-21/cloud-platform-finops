/**
 * Unit tests for the Cost Report Generator Lambda.
 * Validates: Requirements 9.8, 9.9
 *
 * Test cases:
 * 1. aggregateCostData with entries from 3 environments and 4 services produces correct totals
 * 2. reportFormatter formats output with environment breakdown, service breakdown, total, and period
 * 3. delivery.sendToSlack sends POST request with correct payload (mock global fetch)
 * 4. delivery.publishToSNS publishes to correct topic ARN with formatted message
 * 5. handler gracefully handles Cost Explorer API failure (returns error info, doesn't throw)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getCostsByPeriod, aggregateFromDynamoDB } from '../../src/costAggregator.mjs';
import { formatEmailReport, formatSlackReport } from '../../src/reportFormatter.mjs';
import { publishToSNS, sendToSlack } from '../../src/delivery.mjs';
import { handler } from '../../src/index.mjs';

describe('Cost Report Generator — Unit Tests', () => {
  describe('1. Aggregation with multiple environments and services', () => {
    it('aggregates Cost Explorer data from 3 environments and 4 services correctly', async () => {
      const mockCeClient = {
        send: vi.fn().mockResolvedValue({
          ResultsByTime: [
            {
              Groups: [
                {
                  Keys: ['Amazon EC2', 'Environment$production'],
                  Metrics: { UnblendedCost: { Amount: '15.00' } },
                },
                {
                  Keys: ['Amazon DynamoDB', 'Environment$production'],
                  Metrics: { UnblendedCost: { Amount: '2.50' } },
                },
                {
                  Keys: ['Amazon EC2', 'Environment$staging'],
                  Metrics: { UnblendedCost: { Amount: '8.00' } },
                },
                {
                  Keys: ['Amazon S3', 'Environment$staging'],
                  Metrics: { UnblendedCost: { Amount: '1.20' } },
                },
                {
                  Keys: ['Amazon EC2', 'Environment$dev'],
                  Metrics: { UnblendedCost: { Amount: '4.00' } },
                },
                {
                  Keys: ['AWS Lambda', 'Environment$dev'],
                  Metrics: { UnblendedCost: { Amount: '0.80' } },
                },
                {
                  Keys: ['Amazon DynamoDB', 'Environment$dev'],
                  Metrics: { UnblendedCost: { Amount: '0.50' } },
                },
                {
                  Keys: ['Amazon S3', 'Environment$production'],
                  Metrics: { UnblendedCost: { Amount: '3.00' } },
                },
              ],
            },
          ],
        }),
      };

      const result = await getCostsByPeriod(mockCeClient, '2024-03-01', '2024-04-01');

      // Total should equal sum of all amounts: 15+2.5+8+1.2+4+0.8+0.5+3 = 35.00
      expect(result.total).toBe(35.00);
      expect(result.period).toBe('2024-03');

      // 3 environments
      expect(Object.keys(result.byEnvironment)).toHaveLength(3);
      expect(result.byEnvironment.production).toBe(20.50); // 15+2.5+3
      expect(result.byEnvironment.staging).toBe(9.20);     // 8+1.2
      expect(result.byEnvironment.dev).toBe(5.30);         // 4+0.8+0.5

      // 4 services
      expect(Object.keys(result.byService)).toHaveLength(4);
      expect(result.byService['Amazon EC2']).toBe(27.00);      // 15+8+4
      expect(result.byService['Amazon DynamoDB']).toBe(3.00);  // 2.5+0.5
      expect(result.byService['Amazon S3']).toBe(4.20);        // 1.2+3
      expect(result.byService['AWS Lambda']).toBe(0.80);       // 0.8
    });

    it('aggregates DynamoDB data from 3 environments and 4 services correctly', async () => {
      const mockDocClient = {
        send: vi.fn().mockResolvedValue({
          Items: [
            { amount: 15.00, environment: 'production', service: 'ecs' },
            { amount: 2.50, environment: 'production', service: 'dynamodb' },
            { amount: 8.00, environment: 'staging', service: 'ecs' },
            { amount: 1.20, environment: 'staging', service: 's3' },
            { amount: 4.00, environment: 'dev', service: 'ecs' },
            { amount: 0.80, environment: 'dev', service: 'lambda' },
            { amount: 0.50, environment: 'dev', service: 'dynamodb' },
            { amount: 3.00, environment: 'production', service: 's3' },
          ],
        }),
      };

      const result = await aggregateFromDynamoDB(mockDocClient, '2024-03');

      expect(result.total).toBe(35.00);
      expect(result.period).toBe('2024-03');

      // 3 environments
      expect(Object.keys(result.byEnvironment)).toHaveLength(3);
      expect(result.byEnvironment.production).toBe(20.50);
      expect(result.byEnvironment.staging).toBe(9.20);
      expect(result.byEnvironment.dev).toBe(5.30);

      // 4 services
      expect(Object.keys(result.byService)).toHaveLength(4);
      expect(result.byService.ecs).toBe(27.00);
      expect(result.byService.dynamodb).toBe(3.00);
      expect(result.byService.s3).toBe(4.20);
      expect(result.byService.lambda).toBe(0.80);
    });
  });

  describe('2. Report format includes all required sections', () => {
    const costData = {
      total: 35.00,
      byEnvironment: { production: 20.50, staging: 9.20, dev: 5.30 },
      byService: { ecs: 27.00, dynamodb: 3.00, s3: 4.20, lambda: 0.80 },
      period: '2024-03',
    };

    it('email report contains environment breakdown, service breakdown, total, and period', () => {
      const report = formatEmailReport(costData);

      // Period in header
      expect(report).toContain('2024-03');

      // Total spend
      expect(report).toContain('£35.00');

      // Environment breakdown section
      expect(report).toContain('Cost by Environment');
      expect(report).toContain('production');
      expect(report).toContain('staging');
      expect(report).toContain('dev');
      expect(report).toContain('£20.50');
      expect(report).toContain('£9.20');
      expect(report).toContain('£5.30');

      // Service breakdown section
      expect(report).toContain('Cost by Service');
      expect(report).toContain('ecs');
      expect(report).toContain('dynamodb');
      expect(report).toContain('s3');
      expect(report).toContain('lambda');
      expect(report).toContain('£27.00');
      expect(report).toContain('£3.00');
      expect(report).toContain('£4.20');
      expect(report).toContain('£0.80');
    });

    it('Slack report contains environment breakdown, service breakdown, total, and period', () => {
      const result = formatSlackReport(costData);

      expect(result.blocks).toBeDefined();
      expect(Array.isArray(result.blocks)).toBe(true);

      // Header with period
      const header = result.blocks.find(b => b.type === 'header');
      expect(header).toBeDefined();
      expect(header.text.text).toContain('2024-03');

      // Total spend
      const totalSection = result.blocks.find(
        b => b.type === 'section' && b.text.text.includes('Total Spend')
      );
      expect(totalSection).toBeDefined();
      expect(totalSection.text.text).toContain('£35.00');

      // Environment breakdown
      const envSection = result.blocks.find(
        b => b.type === 'section' && b.text.text.includes('Cost by Environment')
      );
      expect(envSection).toBeDefined();
      expect(envSection.text.text).toContain('production');
      expect(envSection.text.text).toContain('staging');
      expect(envSection.text.text).toContain('dev');

      // Service breakdown
      const svcSection = result.blocks.find(
        b => b.type === 'section' && b.text.text.includes('Cost by Service')
      );
      expect(svcSection).toBeDefined();
      expect(svcSection.text.text).toContain('ecs');
      expect(svcSection.text.text).toContain('dynamodb');
      expect(svcSection.text.text).toContain('s3');
      expect(svcSection.text.text).toContain('lambda');
    });
  });

  describe('3. Slack webhook delivery with mock', () => {
    let originalFetch;

    beforeEach(() => {
      originalFetch = globalThis.fetch;
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('sends POST request with correct payload to webhook URL', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve('ok'),
      });

      const slackReport = {
        blocks: [
          { type: 'header', text: { type: 'plain_text', text: 'FinOps Cost Report — 2024-03' } },
          { type: 'section', text: { type: 'mrkdwn', text: '*Total Spend:* £35.00' } },
        ],
      };

      const webhookUrl = 'https://hooks.slack.com/services/T00/B00/xxx';
      const result = await sendToSlack(webhookUrl, slackReport);

      expect(result.ok).toBe(true);
      expect(globalThis.fetch).toHaveBeenCalledOnce();
      expect(globalThis.fetch).toHaveBeenCalledWith(
        webhookUrl,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(slackReport),
        }
      );
    });

    it('throws descriptive error when webhook returns non-OK response', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        text: () => Promise.resolve('channel_not_found'),
      });

      await expect(
        sendToSlack('https://hooks.slack.com/services/T00/B00/bad', { blocks: [] })
      ).rejects.toThrow('Slack webhook failed (404): channel_not_found');
    });
  });

  describe('4. SNS publish with mock', () => {
    it('publishes formatted message to correct topic ARN', async () => {
      const mockSnsClient = {
        send: vi.fn().mockResolvedValue({ MessageId: 'msg-abc-123' }),
      };

      const topicArn = 'arn:aws:sns:eu-west-2:111222333444:finops-cost-reports';
      const report = 'FinOps Monthly Cost Report — 2024-03\nTotal: £35.00';

      const result = await publishToSNS(mockSnsClient, topicArn, report);

      expect(result.messageId).toBe('msg-abc-123');
      expect(mockSnsClient.send).toHaveBeenCalledOnce();

      const command = mockSnsClient.send.mock.calls[0][0];
      expect(command.input.TopicArn).toBe(topicArn);
      expect(command.input.Subject).toBe('FinOps Monthly Cost Report');
      expect(command.input.Message).toBe(report);
    });

    it('propagates SNS client errors', async () => {
      const mockSnsClient = {
        send: vi.fn().mockRejectedValue(new Error('Topic does not exist')),
      };

      await expect(
        publishToSNS(mockSnsClient, 'arn:aws:sns:eu-west-2:000:invalid', 'report')
      ).rejects.toThrow('Topic does not exist');
    });
  });

  describe('5. Error handling when Cost Explorer API fails', () => {
    let originalEnv;
    let originalFetch;

    beforeEach(() => {
      originalEnv = { ...process.env };
      originalFetch = globalThis.fetch;
      process.env.SNS_TOPIC_ARN = 'arn:aws:sns:eu-west-2:123456789:cost-reports';
      process.env.SLACK_WEBHOOK_URL = 'https://hooks.slack.com/services/T00/B00/xxx';
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: () => Promise.resolve('ok'),
      });
    });

    afterEach(() => {
      process.env = originalEnv;
      globalThis.fetch = originalFetch;
    });

    it('falls back to DynamoDB when Cost Explorer fails and returns results without throwing', async () => {
      const deps = {
        ceClient: {
          send: vi.fn().mockRejectedValue(new Error('AccessDeniedException: Not authorized')),
        },
        snsClient: {
          send: vi.fn().mockResolvedValue({ MessageId: 'msg-fallback' }),
        },
        docClient: {
          send: vi.fn().mockResolvedValue({
            Items: [
              { amount: 10.00, environment: 'production', service: 'ecs' },
              { amount: 5.00, environment: 'staging', service: 'ecs' },
              { amount: 2.00, environment: 'dev', service: 'dynamodb' },
            ],
          }),
        },
      };

      const result = await handler({}, {}, deps);

      // Should not throw — graceful fallback
      expect(result).toBeDefined();
      expect(result.total).toBe(17.00);
      expect(result.period).toBeDefined();
      expect(result.deliveredTo).toContain('sns');
      expect(result.deliveredTo).toContain('slack');
    });

    it('returns error when both Cost Explorer and DynamoDB fail (throws, does not crash silently)', async () => {
      const deps = {
        ceClient: {
          send: vi.fn().mockRejectedValue(new Error('Cost Explorer timeout')),
        },
        snsClient: {
          send: vi.fn().mockResolvedValue({ MessageId: 'msg-x' }),
        },
        docClient: {
          send: vi.fn().mockRejectedValue(new Error('DynamoDB connection refused')),
        },
      };

      await expect(handler({}, {}, deps)).rejects.toThrow('Unable to retrieve cost data');
    });

    it('continues delivery when Cost Explorer fails but DynamoDB succeeds — does not propagate CE error', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const deps = {
        ceClient: {
          send: vi.fn().mockRejectedValue(new Error('ThrottlingException')),
        },
        snsClient: {
          send: vi.fn().mockResolvedValue({ MessageId: 'msg-ok' }),
        },
        docClient: {
          send: vi.fn().mockResolvedValue({
            Items: [
              { amount: 7.50, environment: 'production', service: 'alb' },
            ],
          }),
        },
      };

      const result = await handler({}, {}, deps);

      expect(result.total).toBe(7.50);
      expect(result.deliveredTo).toContain('sns');

      // Verify the warning was logged about Cost Explorer fallback
      const logCalls = consoleSpy.mock.calls.map(call => call[0]);
      const fallbackLog = logCalls.find(msg => msg.includes('Cost Explorer unavailable'));
      expect(fallbackLog).toBeDefined();

      consoleSpy.mockRestore();
    });
  });
});
