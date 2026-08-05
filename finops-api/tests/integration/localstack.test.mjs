/**
 * LocalStack Integration Tests — FinOps API Layer
 *
 * Tests that the FinOps API data layer can interact with DynamoDB tables
 * provisioned by Terraform on LocalStack. Validates write/read round-trips,
 * query patterns used by the API services, and error handling.
 *
 * Requirements: 4.10, 5.2, 5.4
 *
 * Prerequisites:
 *   - LocalStack running on localhost:4566
 *   - scripts/localstack-deploy.sh has been executed (tables provisioned)
 *
 * Environment variables:
 *   AWS_ENDPOINT_URL              - LocalStack endpoint (http://localhost:4566)
 *   AWS_ACCESS_KEY_ID             - Fake credentials (test)
 *   AWS_SECRET_ACCESS_KEY         - Fake credentials (test)
 *   AWS_DEFAULT_REGION            - Region (eu-west-2)
 *   DYNAMODB_COST_TABLE           - CostData table name
 *   DYNAMODB_SCAN_TABLE           - ScanResults table name
 *   DYNAMODB_RECOMMENDATIONS_TABLE - Recommendations table name
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  DynamoDBClient,
  ListTablesCommand,
  DescribeTableCommand,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  QueryCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const ENDPOINT_URL = process.env.AWS_ENDPOINT_URL || 'http://localhost:4566';
const REGION = process.env.AWS_DEFAULT_REGION || 'eu-west-2';

const COST_TABLE =
  process.env.DYNAMODB_COST_TABLE || 'cloud-platform-finops-local-cost-data';
const SCAN_TABLE =
  process.env.DYNAMODB_SCAN_TABLE || 'cloud-platform-finops-local-scan-results';
const RECOMMENDATIONS_TABLE =
  process.env.DYNAMODB_RECOMMENDATIONS_TABLE ||
  'cloud-platform-finops-local-recommendations';

// ---------------------------------------------------------------------------
// Client setup
// ---------------------------------------------------------------------------

const dynamoClient = new DynamoDBClient({
  endpoint: ENDPOINT_URL,
  region: REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
  },
});

const docClient = DynamoDBDocumentClient.from(dynamoClient, {
  marshallOptions: { removeUndefinedValues: true },
});

// ---------------------------------------------------------------------------
// Test data cleanup tracking
// ---------------------------------------------------------------------------

const itemsToCleanup = [];

afterAll(async () => {
  for (const { table, key } of itemsToCleanup) {
    try {
      await docClient.send(new DeleteCommand({ TableName: table, Key: key }));
    } catch {
      // Best-effort cleanup
    }
  }
});

// ---------------------------------------------------------------------------
// Tests — Table Existence
// ---------------------------------------------------------------------------

describe('LocalStack Integration — Table Verification', () => {
  let tables;

  beforeAll(async () => {
    const response = await dynamoClient.send(new ListTablesCommand({}));
    tables = response.TableNames || [];
  });

  it('should list all three DynamoDB tables provisioned by Terraform', () => {
    expect(tables).toContain(COST_TABLE);
    expect(tables).toContain(SCAN_TABLE);
    expect(tables).toContain(RECOMMENDATIONS_TABLE);
  });

  it('should have CostData table with pk/sk key schema', async () => {
    const response = await dynamoClient.send(
      new DescribeTableCommand({ TableName: COST_TABLE })
    );
    const keySchema = response.Table.KeySchema;

    expect(keySchema).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ AttributeName: 'pk', KeyType: 'HASH' }),
        expect.objectContaining({ AttributeName: 'sk', KeyType: 'RANGE' }),
      ])
    );
  });

  it('should have ScanResults table with pk/sk key schema', async () => {
    const response = await dynamoClient.send(
      new DescribeTableCommand({ TableName: SCAN_TABLE })
    );
    const keySchema = response.Table.KeySchema;

    expect(keySchema).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ AttributeName: 'pk', KeyType: 'HASH' }),
        expect.objectContaining({ AttributeName: 'sk', KeyType: 'RANGE' }),
      ])
    );
  });

  it('should have Recommendations table with pk/sk key schema', async () => {
    const response = await dynamoClient.send(
      new DescribeTableCommand({ TableName: RECOMMENDATIONS_TABLE })
    );
    const keySchema = response.Table.KeySchema;

    expect(keySchema).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ AttributeName: 'pk', KeyType: 'HASH' }),
        expect.objectContaining({ AttributeName: 'sk', KeyType: 'RANGE' }),
      ])
    );
  });
});

// ---------------------------------------------------------------------------
// Tests — CostData Write/Read (API patterns)
// ---------------------------------------------------------------------------

describe('LocalStack Integration — CostData API Operations', () => {
  const testPeriod = '2024-03';
  const costItems = [
    {
      pk: `COST#${testPeriod}`,
      sk: 'ENV#dev#SVC#ecs',
      amount: 3.2,
      currency: 'GBP',
      environment: 'dev',
      service: 'ecs',
      period: testPeriod,
      updatedAt: '2024-03-15T10:00:00Z',
    },
    {
      pk: `COST#${testPeriod}`,
      sk: 'ENV#dev#SVC#dynamodb',
      amount: 0.5,
      currency: 'GBP',
      environment: 'dev',
      service: 'dynamodb',
      period: testPeriod,
      updatedAt: '2024-03-15T10:00:00Z',
    },
    {
      pk: `COST#${testPeriod}`,
      sk: 'ENV#staging#SVC#ecs',
      amount: 4.1,
      currency: 'GBP',
      environment: 'staging',
      service: 'ecs',
      period: testPeriod,
      updatedAt: '2024-03-15T10:00:00Z',
    },
    {
      pk: `COST#${testPeriod}`,
      sk: 'ENV#production#SVC#alb',
      amount: 5.2,
      currency: 'GBP',
      environment: 'production',
      service: 'alb',
      period: testPeriod,
      updatedAt: '2024-03-15T10:00:00Z',
    },
  ];

  beforeAll(async () => {
    for (const item of costItems) {
      await docClient.send(new PutCommand({ TableName: COST_TABLE, Item: item }));
      itemsToCleanup.push({ table: COST_TABLE, key: { pk: item.pk, sk: item.sk } });
    }
  });

  it('should retrieve all cost items for a period via partition key query', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: COST_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': `COST#${testPeriod}` },
      })
    );

    expect(response.Items).toHaveLength(4);
  });

  it('should correctly aggregate totals across all items', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: COST_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': `COST#${testPeriod}` },
      })
    );

    const total = response.Items.reduce((sum, item) => sum + item.amount, 0);
    expect(total).toBeCloseTo(13.0, 2);
  });

  it('should aggregate by environment correctly', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: COST_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': `COST#${testPeriod}` },
      })
    );

    const byEnvironment = {};
    for (const item of response.Items) {
      byEnvironment[item.environment] =
        (byEnvironment[item.environment] || 0) + item.amount;
    }

    expect(byEnvironment.dev).toBeCloseTo(3.7, 2);
    expect(byEnvironment.staging).toBeCloseTo(4.1, 2);
    expect(byEnvironment.production).toBeCloseTo(5.2, 2);
  });

  it('should aggregate by service correctly', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: COST_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': `COST#${testPeriod}` },
      })
    );

    const byService = {};
    for (const item of response.Items) {
      byService[item.service] = (byService[item.service] || 0) + item.amount;
    }

    expect(byService.ecs).toBeCloseTo(7.3, 2);
    expect(byService.dynamodb).toBeCloseTo(0.5, 2);
    expect(byService.alb).toBeCloseTo(5.2, 2);
  });

  it('should filter by sort key prefix (environment-specific query)', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: COST_TABLE,
        KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
        ExpressionAttributeValues: {
          ':pk': `COST#${testPeriod}`,
          ':prefix': 'ENV#dev',
        },
      })
    );

    expect(response.Items).toHaveLength(2);
    expect(response.Items.every((item) => item.environment === 'dev')).toBe(true);
  });

  it('should return empty results for a non-existent period', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: COST_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': 'COST#1999-01' },
      })
    );

    expect(response.Items).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Tests — ScanResults Write/Read (Scanner patterns)
// ---------------------------------------------------------------------------

describe('LocalStack Integration — ScanResults API Operations', () => {
  const scanTimestamp = '2024-03-15T08:00:00Z';
  const scanItem = {
    pk: 'SCAN#orphaned-resources',
    sk: `TS#${scanTimestamp}`,
    resources: [
      {
        resourceId: 'vol-abc123',
        resourceType: 'ebs-volume',
        region: 'eu-west-2',
        estimatedMonthlyCost: 2.4,
        reason: 'Unattached for 30+ days',
      },
      {
        resourceId: 'eipalloc-xyz789',
        resourceType: 'elastic-ip',
        region: 'eu-west-2',
        estimatedMonthlyCost: 3.6,
        reason: 'Not associated with any instance',
      },
    ],
    totalEstimatedCost: 6.0,
    scanTimestamp,
  };

  beforeAll(async () => {
    await docClient.send(new PutCommand({ TableName: SCAN_TABLE, Item: scanItem }));
    itemsToCleanup.push({
      table: SCAN_TABLE,
      key: { pk: scanItem.pk, sk: scanItem.sk },
    });
  });

  it('should store and retrieve scan results with nested resource arrays', async () => {
    const response = await docClient.send(
      new GetCommand({
        TableName: SCAN_TABLE,
        Key: { pk: scanItem.pk, sk: scanItem.sk },
      })
    );

    expect(response.Item).toBeDefined();
    expect(response.Item.resources).toHaveLength(2);
    expect(response.Item.totalEstimatedCost).toBe(6.0);
  });

  it('should retrieve the latest scan using reverse sort order', async () => {
    // Insert an older scan
    const olderScan = {
      pk: 'SCAN#orphaned-resources',
      sk: 'TS#2024-02-01T08:00:00Z',
      resources: [
        {
          resourceId: 'vol-old111',
          resourceType: 'ebs-volume',
          region: 'eu-west-2',
          estimatedMonthlyCost: 1.0,
          reason: 'Old scan',
        },
      ],
      totalEstimatedCost: 1.0,
      scanTimestamp: '2024-02-01T08:00:00Z',
    };
    await docClient.send(new PutCommand({ TableName: SCAN_TABLE, Item: olderScan }));
    itemsToCleanup.push({
      table: SCAN_TABLE,
      key: { pk: olderScan.pk, sk: olderScan.sk },
    });

    // Query in reverse order (newest first) with limit 1
    const response = await docClient.send(
      new QueryCommand({
        TableName: SCAN_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': 'SCAN#orphaned-resources' },
        ScanIndexForward: false,
        Limit: 1,
      })
    );

    expect(response.Items).toHaveLength(1);
    expect(response.Items[0].sk).toBe(`TS#${scanTimestamp}`);
    expect(response.Items[0].totalEstimatedCost).toBe(6.0);
  });

  it('should preserve all resource fields through DynamoDB round-trip', async () => {
    const response = await docClient.send(
      new GetCommand({
        TableName: SCAN_TABLE,
        Key: { pk: scanItem.pk, sk: scanItem.sk },
      })
    );

    const resource = response.Item.resources[0];
    expect(resource.resourceId).toBe('vol-abc123');
    expect(resource.resourceType).toBe('ebs-volume');
    expect(resource.region).toBe('eu-west-2');
    expect(resource.estimatedMonthlyCost).toBe(2.4);
    expect(resource.reason).toBe('Unattached for 30+ days');
  });
});

// ---------------------------------------------------------------------------
// Tests — Recommendations Write/Read
// ---------------------------------------------------------------------------

describe('LocalStack Integration — Recommendations API Operations', () => {
  const recommendations = [
    {
      pk: 'REC#scheduling',
      sk: 'RES#ecs-service/finops-api-dev',
      type: 'scheduling',
      resourceId: 'ecs-service/finops-api-dev',
      resourceType: 'ecs-service',
      action: 'Scale to 0 outside business hours',
      estimatedMonthlySavings: 8.5,
      confidence: 'high',
      createdAt: '2024-03-10T09:00:00Z',
    },
    {
      pk: 'REC#rightsizing',
      sk: 'RES#i-0123456789abcdef0',
      type: 'rightsizing',
      resourceId: 'i-0123456789abcdef0',
      resourceType: 'ec2-instance',
      action: 'Downsize from t3.medium to t3.small',
      estimatedMonthlySavings: 12.0,
      confidence: 'medium',
      createdAt: '2024-03-12T14:00:00Z',
    },
  ];

  beforeAll(async () => {
    for (const rec of recommendations) {
      await docClient.send(
        new PutCommand({ TableName: RECOMMENDATIONS_TABLE, Item: rec })
      );
      itemsToCleanup.push({
        table: RECOMMENDATIONS_TABLE,
        key: { pk: rec.pk, sk: rec.sk },
      });
    }
  });

  it('should store and retrieve recommendations by category', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: RECOMMENDATIONS_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': 'REC#scheduling' },
      })
    );

    expect(response.Items).toHaveLength(1);
    expect(response.Items[0].type).toBe('scheduling');
    expect(response.Items[0].estimatedMonthlySavings).toBe(8.5);
  });

  it('should retrieve rightsizing recommendations', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: RECOMMENDATIONS_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': 'REC#rightsizing' },
      })
    );

    expect(response.Items).toHaveLength(1);
    expect(response.Items[0].action).toBe('Downsize from t3.medium to t3.small');
    expect(response.Items[0].confidence).toBe('medium');
  });

  it('should preserve numeric precision in savings estimates', async () => {
    const response = await docClient.send(
      new GetCommand({
        TableName: RECOMMENDATIONS_TABLE,
        Key: { pk: 'REC#scheduling', sk: 'RES#ecs-service/finops-api-dev' },
      })
    );

    expect(response.Item.estimatedMonthlySavings).toBe(8.5);
    expect(typeof response.Item.estimatedMonthlySavings).toBe('number');
  });
});

// ---------------------------------------------------------------------------
// Tests — Error Handling
// ---------------------------------------------------------------------------

describe('LocalStack Integration — Error Handling', () => {
  it('should reject operations on non-existent tables', async () => {
    await expect(
      docClient.send(
        new GetCommand({
          TableName: 'non-existent-table-xyz',
          Key: { pk: 'test', sk: 'test' },
        })
      )
    ).rejects.toThrow();
  });

  it('should return undefined Item for non-existent keys', async () => {
    const response = await docClient.send(
      new GetCommand({
        TableName: COST_TABLE,
        Key: { pk: 'COST#9999-99', sk: 'ENV#nonexistent#SVC#none' },
      })
    );

    expect(response.Item).toBeUndefined();
  });

  it('should return empty Items array for queries with no matches', async () => {
    const response = await docClient.send(
      new QueryCommand({
        TableName: RECOMMENDATIONS_TABLE,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': 'REC#nonexistent-category' },
      })
    );

    expect(response.Items).toHaveLength(0);
  });
});
