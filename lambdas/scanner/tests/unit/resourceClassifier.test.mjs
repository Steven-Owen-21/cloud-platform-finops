import { describe, it, expect, vi } from 'vitest';
import {
  getUnattachedVolumes,
  getUnassociatedElasticIps,
  getIdleLoadBalancers
} from '../../src/resourceClassifier.mjs';

function mockClient(response) {
  return { send: vi.fn().mockResolvedValue(response) };
}

describe('resourceClassifier', () => {
  describe('getUnattachedVolumes', () => {
    it('returns volumes with state available', async () => {
      const ec2Client = mockClient({
        Volumes: [
          { VolumeId: 'vol-123', AvailabilityZone: 'eu-west-2a', Size: 50 },
          { VolumeId: 'vol-456', AvailabilityZone: 'eu-west-2b', Size: 100 }
        ]
      });

      const result = await getUnattachedVolumes(ec2Client);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        resourceId: 'vol-123',
        resourceType: 'ebs-volume',
        region: 'eu-west-2',
        reason: 'Unattached EBS volume (state: available)',
        sizeGb: 50
      });
    });

    it('returns empty array when no volumes found', async () => {
      const ec2Client = mockClient({ Volumes: [] });
      const result = await getUnattachedVolumes(ec2Client);
      expect(result).toEqual([]);
    });
  });

  describe('getUnassociatedElasticIps', () => {
    it('returns only EIPs without an AssociationId', async () => {
      const ec2Client = mockClient({
        Addresses: [
          { AllocationId: 'eipalloc-111', AssociationId: null },
          { AllocationId: 'eipalloc-222', AssociationId: 'eipassoc-abc' },
          { AllocationId: 'eipalloc-333' }  // undefined AssociationId
        ]
      });

      const result = await getUnassociatedElasticIps(ec2Client);

      expect(result).toHaveLength(2);
      expect(result[0].resourceId).toBe('eipalloc-111');
      expect(result[1].resourceId).toBe('eipalloc-333');
      expect(result[0].resourceType).toBe('elastic-ip');
    });

    it('returns empty array when all EIPs are associated', async () => {
      const ec2Client = mockClient({
        Addresses: [
          { AllocationId: 'eipalloc-111', AssociationId: 'eipassoc-abc' }
        ]
      });

      const result = await getUnassociatedElasticIps(ec2Client);
      expect(result).toEqual([]);
    });
  });

  describe('getIdleLoadBalancers', () => {
    it('returns ALBs with no healthy targets', async () => {
      const responses = [
        // DescribeLoadBalancers
        {
          LoadBalancers: [
            { LoadBalancerArn: 'arn:aws:elasticloadbalancing:eu-west-2:123:loadbalancer/app/my-alb/abc', Type: 'application' }
          ]
        },
        // DescribeTargetGroups
        {
          TargetGroups: [
            { TargetGroupArn: 'arn:aws:elasticloadbalancing:eu-west-2:123:targetgroup/my-tg/def' }
          ]
        },
        // DescribeTargetHealth
        {
          TargetHealthDescriptions: [
            { TargetHealth: { State: 'unhealthy' } }
          ]
        }
      ];

      let callIndex = 0;
      const elbClient = { send: vi.fn(() => Promise.resolve(responses[callIndex++])) };

      const result = await getIdleLoadBalancers(elbClient);

      expect(result).toHaveLength(1);
      expect(result[0].resourceType).toBe('alb');
      expect(result[0].reason).toContain('no healthy targets');
    });

    it('excludes ALBs with healthy targets', async () => {
      const responses = [
        {
          LoadBalancers: [
            { LoadBalancerArn: 'arn:aws:alb/healthy', Type: 'application' }
          ]
        },
        {
          TargetGroups: [
            { TargetGroupArn: 'arn:aws:tg/healthy' }
          ]
        },
        {
          TargetHealthDescriptions: [
            { TargetHealth: { State: 'healthy' } }
          ]
        }
      ];

      let callIndex = 0;
      const elbClient = { send: vi.fn(() => Promise.resolve(responses[callIndex++])) };

      const result = await getIdleLoadBalancers(elbClient);
      expect(result).toEqual([]);
    });

    it('skips non-application load balancers', async () => {
      const elbClient = mockClient({
        LoadBalancers: [
          { LoadBalancerArn: 'arn:aws:nlb/test', Type: 'network' }
        ]
      });

      const result = await getIdleLoadBalancers(elbClient);
      expect(result).toEqual([]);
    });
  });
});
