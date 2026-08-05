import { describe, it, expect, vi } from 'vitest';
import {
  getUnattachedVolumes,
  getUnassociatedElasticIps
} from '../../src/resourceClassifier.mjs';
import { estimateMonthlyCost } from '../../src/costEstimator.mjs';
import { formatScanResults, publishToSNS } from '../../src/notifier.mjs';

/**
 * Consolidated unit tests for the Orphaned Resource Scanner.
 * Validates: Requirements 9.5, 9.6, 9.9
 */

function mockClient(response) {
  return { send: vi.fn().mockResolvedValue(response) };
}

describe('Orphaned Resource Scanner', () => {
  describe('getUnattachedVolumes — identifies unattached EBS volumes', () => {
    it('identifies an unattached EBS volume (state: available)', async () => {
      const ec2Client = mockClient({
        Volumes: [
          { VolumeId: 'vol-aaa111', AvailabilityZone: 'eu-west-2a', Size: 30 }
        ]
      });

      const result = await getUnattachedVolumes(ec2Client);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        resourceId: 'vol-aaa111',
        resourceType: 'ebs-volume',
        region: 'eu-west-2',
        reason: 'Unattached EBS volume (state: available)',
        sizeGb: 30
      });
    });

    it('excludes attached EBS volumes (only available volumes returned by filter)', async () => {
      // The DescribeVolumes command uses a filter for status=available,
      // so attached volumes never appear in the response.
      // An empty response means no unattached volumes exist.
      const ec2Client = mockClient({ Volumes: [] });

      const result = await getUnattachedVolumes(ec2Client);

      expect(result).toEqual([]);
      // Verify the filter was sent correctly
      const command = ec2Client.send.mock.calls[0][0];
      expect(command.input.Filters).toEqual([
        { Name: 'status', Values: ['available'] }
      ]);
    });
  });

  describe('getUnassociatedElasticIps — identifies unassociated Elastic IPs', () => {
    it('identifies an Elastic IP without an AssociationId', async () => {
      const ec2Client = mockClient({
        Addresses: [
          { AllocationId: 'eipalloc-orphan1', AssociationId: null },
          { AllocationId: 'eipalloc-inuse1', AssociationId: 'eipassoc-xyz' }
        ]
      });

      const result = await getUnassociatedElasticIps(ec2Client);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        resourceId: 'eipalloc-orphan1',
        resourceType: 'elastic-ip',
        region: 'eu-west-2',
        reason: 'Elastic IP not associated with any resource'
      });
    });

    it('excludes Elastic IPs that have an AssociationId', async () => {
      const ec2Client = mockClient({
        Addresses: [
          { AllocationId: 'eipalloc-used1', AssociationId: 'eipassoc-aaa' },
          { AllocationId: 'eipalloc-used2', AssociationId: 'eipassoc-bbb' }
        ]
      });

      const result = await getUnassociatedElasticIps(ec2Client);

      expect(result).toEqual([]);
    });
  });

  describe('estimateMonthlyCost — cost estimation for known resource types', () => {
    it('estimates EBS volume cost using size * per-GB rate', () => {
      const cost = estimateMonthlyCost({ resourceType: 'ebs-volume', sizeGb: 50 });
      // 50 GB * $0.10/GB = $5.00
      expect(cost).toBeCloseTo(5.0);
    });

    it('estimates Elastic IP unused cost as fixed monthly rate', () => {
      const cost = estimateMonthlyCost({ resourceType: 'elastic-ip' });
      expect(cost).toBe(3.65);
    });

    it('estimates ALB minimum monthly cost', () => {
      const cost = estimateMonthlyCost({ resourceType: 'alb' });
      expect(cost).toBe(16.20);
    });

    it('returns 0 for unknown resource types', () => {
      const cost = estimateMonthlyCost({ resourceType: 'rds-instance' });
      expect(cost).toBe(0);
    });
  });

  describe('publishToSNS — SNS publish with formatted message', () => {
    it('publishes formatted scan results to SNS topic', async () => {
      const snsClient = {
        send: vi.fn().mockResolvedValue({ MessageId: 'msg-scanner-001' })
      };

      const resources = [
        { resourceId: 'vol-test1', resourceType: 'ebs-volume', estimatedMonthlyCost: 5.0, reason: 'Unattached' },
        { resourceId: 'eipalloc-test1', resourceType: 'elastic-ip', estimatedMonthlyCost: 3.65, reason: 'Unused' }
      ];

      const message = formatScanResults(resources);
      const topicArn = 'arn:aws:sns:eu-west-2:123456789012:finops-alerts';

      const result = await publishToSNS(snsClient, topicArn, message);

      expect(result).toEqual({ MessageId: 'msg-scanner-001' });
      expect(snsClient.send).toHaveBeenCalledOnce();

      const command = snsClient.send.mock.calls[0][0];
      expect(command.input.TopicArn).toBe(topicArn);
      expect(command.input.Message).toContain('vol-test1');
      expect(command.input.Message).toContain('eipalloc-test1');
      expect(command.input.Message).toContain('$5.00');
      expect(command.input.Message).toContain('$3.65');
      expect(command.input.Message).toContain('$8.65');
      expect(command.input.Subject).toContain('Orphaned Resources');
    });
  });
});
