/**
 * Resource Classifier — identifies orphaned AWS resources.
 * All functions accept client instances for testability.
 */

import { DescribeVolumesCommand } from '@aws-sdk/client-ec2';
import { DescribeAddressesCommand } from '@aws-sdk/client-ec2';
import {
  DescribeLoadBalancersCommand,
  DescribeTargetGroupsCommand,
  DescribeTargetHealthCommand
} from '@aws-sdk/client-elastic-load-balancing-v2';

/**
 * Get EBS volumes in "available" state (unattached).
 * @param {import('@aws-sdk/client-ec2').EC2Client} ec2Client
 * @returns {Promise<Array<{resourceId: string, resourceType: string, region: string, reason: string, sizeGb?: number}>>}
 */
export async function getUnattachedVolumes(ec2Client) {
  const command = new DescribeVolumesCommand({
    Filters: [{ Name: 'status', Values: ['available'] }]
  });

  const response = await ec2Client.send(command);
  const volumes = response.Volumes || [];

  return volumes.map((vol) => ({
    resourceId: vol.VolumeId,
    resourceType: 'ebs-volume',
    region: vol.AvailabilityZone?.replace(/[a-z]$/, '') || 'eu-west-2',
    reason: 'Unattached EBS volume (state: available)',
    sizeGb: vol.Size || 0
  }));
}

/**
 * Get Elastic IPs that are not associated with any instance or network interface.
 * @param {import('@aws-sdk/client-ec2').EC2Client} ec2Client
 * @returns {Promise<Array<{resourceId: string, resourceType: string, region: string, reason: string}>>}
 */
export async function getUnassociatedElasticIps(ec2Client) {
  const command = new DescribeAddressesCommand({});
  const response = await ec2Client.send(command);
  const addresses = response.Addresses || [];

  const unassociated = addresses.filter(
    (addr) => !addr.AssociationId
  );

  return unassociated.map((addr) => ({
    resourceId: addr.AllocationId,
    resourceType: 'elastic-ip',
    region: 'eu-west-2',
    reason: 'Elastic IP not associated with any resource'
  }));
}

/**
 * Classify pre-fetched resource descriptions into orphaned and in-use sets.
 * Pure function — no AWS SDK calls. Suitable for property-based testing.
 *
 * @param {{ volumes?: Array<{volumeId: string, state: string}>, elasticIps?: Array<{allocationId: string, associationId: string|null}>, loadBalancers?: Array<{arn: string, hasHealthyTargets: boolean}> }} resources
 * @returns {{ orphanedVolumes: Array<{volumeId: string, state: string}>, orphanedElasticIps: Array<{allocationId: string, associationId: string|null}>, orphanedLoadBalancers: Array<{arn: string, hasHealthyTargets: boolean}> }}
 */
export function classifyResources({ volumes = [], elasticIps = [], loadBalancers = [] } = {}) {
  const orphanedVolumes = volumes.filter((v) => v.state === 'available');
  const orphanedElasticIps = elasticIps.filter((eip) => !eip.associationId);
  const orphanedLoadBalancers = loadBalancers.filter((lb) => !lb.hasHealthyTargets);

  return { orphanedVolumes, orphanedElasticIps, orphanedLoadBalancers };
}

/**
 * Get ALBs that have no healthy targets in any of their target groups.
 * @param {import('@aws-sdk/client-elastic-load-balancing-v2').ElasticLoadBalancingV2Client} elbClient
 * @returns {Promise<Array<{resourceId: string, resourceType: string, region: string, reason: string}>>}
 */
export async function getIdleLoadBalancers(elbClient) {
  const lbResponse = await elbClient.send(new DescribeLoadBalancersCommand({}));
  const loadBalancers = lbResponse.LoadBalancers || [];

  const idleAlbs = [];

  for (const lb of loadBalancers) {
    if (lb.Type !== 'application') continue;

    const tgResponse = await elbClient.send(
      new DescribeTargetGroupsCommand({
        LoadBalancerArn: lb.LoadBalancerArn
      })
    );

    const targetGroups = tgResponse.TargetGroups || [];
    let hasHealthyTargets = false;

    for (const tg of targetGroups) {
      const healthResponse = await elbClient.send(
        new DescribeTargetHealthCommand({
          TargetGroupArn: tg.TargetGroupArn
        })
      );

      const healthDescriptions = healthResponse.TargetHealthDescriptions || [];
      if (healthDescriptions.some((desc) => desc.TargetHealth?.State === 'healthy')) {
        hasHealthyTargets = true;
        break;
      }
    }

    if (!hasHealthyTargets) {
      idleAlbs.push({
        resourceId: lb.LoadBalancerArn,
        resourceType: 'alb',
        region: 'eu-west-2',
        reason:
          targetGroups.length === 0
            ? 'ALB has no target groups'
            : 'ALB has no healthy targets in any target group'
      });
    }
  }

  return idleAlbs;
}
