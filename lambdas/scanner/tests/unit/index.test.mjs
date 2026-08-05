import { describe, it, expect, vi } from 'vitest';
import { handler } from '../../src/index.mjs';

function createMockClients({ volumes = [], addresses = [], loadBalancers = [] } = {}) {
  const ec2Responses = {
    DescribeVolumesCommand: { Volumes: volumes },
    DescribeAddressesCommand: { Addresses: addresses }
  };

  const ec2Client = {
    send: vi.fn((cmd) => {
      const name = cmd.constructor.name;
      return Promise.resolve(ec2Responses[name] || { Volumes: [], Addresses: [] });
    })
  };

  // For ELB, we need sequential responses
  const elbResponses = [
    { LoadBalancers: loadBalancers },
    // Subsequent calls depend on load balancers
  ];

  let elbCallIndex = 0;
  const elbClient = {
    send: vi.fn(() => Promise.resolve(elbResponses[elbCallIndex++] || { TargetGroups: [], TargetHealthDescriptions: [] }))
  };

  const dynamoClient = {
    send: vi.fn().mockResolvedValue({})
  };

  const snsClient = {
    send: vi.fn().mockResolvedValue({ MessageId: 'msg-test' })
  };

  return { ec2Client, elbClient, dynamoClient, snsClient };
}

describe('handler', () => {
  it('scans resources and stores results in DynamoDB', async () => {
    const clients = createMockClients({
      volumes: [{ VolumeId: 'vol-001', AvailabilityZone: 'eu-west-2a', Size: 20 }],
      addresses: [{ AllocationId: 'eipalloc-001', AssociationId: null }]
    });

    const result = await handler({}, {}, {
      ...clients,
      topicArn: 'arn:aws:sns:eu-west-2:123:alerts',
      tableName: 'TestScanResults'
    });

    expect(result.statusCode).toBe(200);
    expect(result.body.resourceCount).toBe(2);
    expect(result.body.totalEstimatedMonthlyCost).toBeCloseTo(5.65); // 20 * 0.10 + 3.65

    // Verify DynamoDB put was called
    expect(clients.dynamoClient.send).toHaveBeenCalledOnce();
    const putCmd = clients.dynamoClient.send.mock.calls[0][0];
    expect(putCmd.input.TableName).toBe('TestScanResults');
    expect(putCmd.input.Item.PK).toBe('SCAN#orphaned-resources');
    expect(putCmd.input.Item.SK).toMatch(/^TS#/);
    expect(putCmd.input.Item.resources).toHaveLength(2);

    // Verify SNS was called (resources found)
    expect(clients.snsClient.send).toHaveBeenCalledOnce();
  });

  it('does not publish to SNS when no orphaned resources found', async () => {
    const clients = createMockClients();

    const result = await handler({}, {}, {
      ...clients,
      topicArn: 'arn:aws:sns:eu-west-2:123:alerts',
      tableName: 'TestScanResults'
    });

    expect(result.statusCode).toBe(200);
    expect(result.body.resourceCount).toBe(0);
    expect(clients.snsClient.send).not.toHaveBeenCalled();
  });

  it('does not publish to SNS when topicArn is empty', async () => {
    const clients = createMockClients({
      volumes: [{ VolumeId: 'vol-001', AvailabilityZone: 'eu-west-2a', Size: 10 }]
    });

    const result = await handler({}, {}, {
      ...clients,
      topicArn: '',
      tableName: 'TestScanResults'
    });

    expect(result.body.resourceCount).toBe(1);
    expect(clients.snsClient.send).not.toHaveBeenCalled();
  });
});
