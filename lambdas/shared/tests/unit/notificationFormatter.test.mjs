import { describe, it, expect } from 'vitest';
import {
  formatDeploymentNotification,
  formatPipelineNotification,
  formatScannerAlert,
} from '../../src/notificationFormatter.mjs';

describe('notificationFormatter', () => {
  describe('formatDeploymentNotification', () => {
    it('formats a successful deployment', () => {
      const event = {
        environment: 'production',
        commitSha: 'abc1234',
        status: 'success',
        timestamp: '2024-01-15T10:30:00Z',
      };

      const result = formatDeploymentNotification(event);

      expect(result.text).toContain('production');
      expect(result.text).toContain('abc1234');
      expect(result.text).toContain('Success');
      expect(result.text).toContain('2024-01-15T10:30:00Z');
      expect(result.blocks).toBeInstanceOf(Array);
      expect(result.blocks.length).toBeGreaterThan(0);
    });

    it('formats a failed deployment', () => {
      const event = {
        environment: 'staging',
        commitSha: 'def5678',
        status: 'failure',
        timestamp: '2024-01-15T11:00:00Z',
      };

      const result = formatDeploymentNotification(event);

      expect(result.text).toContain('Failure');
      expect(result.text).toContain('staging');
      expect(result.text).toContain('def5678');
    });

    it('includes all fields in blocks', () => {
      const event = {
        environment: 'dev',
        commitSha: 'aaa1111',
        status: 'success',
        timestamp: '2024-02-01T08:00:00Z',
      };

      const result = formatDeploymentNotification(event);
      const sectionBlock = result.blocks.find((b) => b.type === 'section');

      expect(sectionBlock).toBeDefined();
      const fieldsText = sectionBlock.fields.map((f) => f.text).join(' ');
      expect(fieldsText).toContain('dev');
      expect(fieldsText).toContain('aaa1111');
      expect(fieldsText).toContain('2024-02-01T08:00:00Z');
    });
  });

  describe('formatPipelineNotification', () => {
    it('formats a passing pipeline', () => {
      const event = {
        status: 'pass',
        duration: 125,
        runLink: 'https://github.com/org/repo/actions/runs/123',
        workflow: 'CI Pipeline',
      };

      const result = formatPipelineNotification(event);

      expect(result.text).toContain('Passed');
      expect(result.text).toContain('2m 5s');
      expect(result.text).toContain('https://github.com/org/repo/actions/runs/123');
      expect(result.text).toContain('CI Pipeline');
      expect(result.blocks).toBeInstanceOf(Array);
    });

    it('formats a failing pipeline', () => {
      const event = {
        status: 'fail',
        duration: 45,
        runLink: 'https://github.com/org/repo/actions/runs/456',
        workflow: 'Deploy',
      };

      const result = formatPipelineNotification(event);

      expect(result.text).toContain('Failed');
      expect(result.text).toContain('45s');
      expect(result.text).toContain('Deploy');
    });

    it('includes run link in blocks', () => {
      const event = {
        status: 'pass',
        duration: 60,
        runLink: 'https://example.com/run/1',
        workflow: 'Test',
      };

      const result = formatPipelineNotification(event);
      const sectionBlock = result.blocks.find((b) => b.type === 'section');
      const fieldsText = sectionBlock.fields.map((f) => f.text).join(' ');

      expect(fieldsText).toContain('https://example.com/run/1');
    });
  });

  describe('formatScannerAlert', () => {
    it('formats an alert with multiple resources', () => {
      const event = {
        resources: [
          { resourceId: 'vol-abc123', resourceType: 'ebs-volume', estimatedMonthlyCost: 2.4 },
          { resourceId: 'eipalloc-xyz', resourceType: 'elastic-ip', estimatedMonthlyCost: 3.6 },
        ],
        totalEstimatedCost: 6.0,
        scanTimestamp: '2024-01-15T08:00:00Z',
      };

      const result = formatScannerAlert(event);

      expect(result.text).toContain('vol-abc123');
      expect(result.text).toContain('eipalloc-xyz');
      expect(result.text).toContain('2.40');
      expect(result.text).toContain('3.60');
      expect(result.text).toContain('6.00');
      expect(result.text).toContain('2024-01-15T08:00:00Z');
      expect(result.blocks).toBeInstanceOf(Array);
    });

    it('includes all resource IDs in blocks', () => {
      const event = {
        resources: [
          { resourceId: 'vol-111', resourceType: 'ebs-volume', estimatedMonthlyCost: 1.0 },
          { resourceId: 'vol-222', resourceType: 'ebs-volume', estimatedMonthlyCost: 2.0 },
        ],
        totalEstimatedCost: 3.0,
        scanTimestamp: '2024-03-01T12:00:00Z',
      };

      const result = formatScannerAlert(event);
      const resourceBlock = result.blocks.find(
        (b) => b.type === 'section' && b.text
      );

      expect(resourceBlock.text.text).toContain('vol-111');
      expect(resourceBlock.text.text).toContain('vol-222');
    });
  });
});
