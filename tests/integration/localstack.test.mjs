/**
 * LocalStack Integration Tests
 *
 * Validates that Terraform-provisioned DynamoDB tables exist and are accessible
 * via the AWS SDK against LocalStack. Tests basic CRUD operations and confirms
 * the FinOps API data layer can interact with provisioned resources.
 *
 * Requirements: 4.10, 5.2, 5.4
 *
 * Prerequisites:
 *   - LocalStack running on localhost:4566
 *   - scripts/localstack-deploy.sh has been executed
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

import { describe, it, expect, beforeAll } from 'vitest';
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

const docClient = DynamoDBDocumentClient.from(dynamoClient);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('LocalStack Integration — DynamoDB Tables', () => {
  describe('Table Provisioning', () => {
    let tables;

    beforeAll(async () => {
      const response = await dynamoClient.send(new ListTablesCommand({}));
      tables = response.TableNames || [];
    });

    it('should have the CostData table provisioned', () => {
      expect(tables).toContain(COST_TABLE);
    });

    it('should have the ScanResults table provisioned', () => {
      expect(tables).toContain(SCAN_TABLE);
    });

    it('should have the Recommendations table provisioned', () => {
      expect(tables).toContain(RECOMMENDATIONS_TABLE);
    });

    it('should have CostData table with correct key schema', async () => {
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

    it('should have tables in ACTIVE status', async () => {
      for (const tableName of [COST_TABLE, SCAN_TABLE, RECOMMENDATIONS_TABLE]) {
        const response = await dynamoClient.send(
          new DescribeTableCommand({ TableName: tableName })
        );
        expect(response.Table.TableStatus).toBe('ACTIVE');
      }
    });
  });

  describe('DynamoDB Put/Get Operations — CostData', () => {
    const testItem = {
      pk: 'COST#2024-01',
      sk: 'ENV#dev#SVC#ecs',
      amount: 6.5,
      currency: 'GBP',
      environment: 'dev',
      service: 'ecs',
      period: '2024-01',
      updatedAt: new Date().toISOString(),
    };

    it('should successfully put an item into CostData table', async () => {
      const response = await docClient.send(
        new PutCommand({
          TableName: COST_TABLE,
          Item: testItem,
        })
      );
      expect(response.$metadata.httpStatusCode).toBe(200);
    });

    it('should successfully get the item back from CostData table', async () => {
      const response = await docClient.send(
        new GetCommand({
          TableName: COST_TABLE,
          Key: { pk: testItem.pk, sk: testItem.sk },
        })
      );

      expect(response.Item).toBeDefined();
      expect(response.Item.pk).toBe(testItem.pk);
      expect(response.Item.sk).toBe(testItem.sk);
      expect(response.Item.amount).toBe(testItem.amount);
      expect(response.Item.currency).toBe(testItem.currency);
      expect(response.Item.environment).toBe(testItem.environment);
      expect(response.Item.service).toBe(testItem.service);
    });

    it('should support querying by partition key', async () => {
      // Put a second item with same pk, different sk
      await docClient.send(
        new PutCommand({
          TableName: COST_TABLE,
          Item: {
            pk: 'COST#2024-01',
            sk: 'ENV#staging#SVC#alb',
            amount: 4.1,
            currency: 'GBP',
            environment: 'staging',
            service: 'alb',
            period: '2024-01',
            updatedAt: new Date().toISOString(),
          },
        })
      );

      const response = await docClient.send(
        new QueryCommand({
          TableName: COST_TABLE,
          KeyConditionExpression: 'pk = :pk',
          ExpressionAttributeValues: { ':pk': 'COST#2024-01' },
        })
      );

      expect(response.Items.length).toBeGreaterThanOrEqual(2);
      expect(response.Items.map((i) => i.sk)).toContain('ENV#dev#SVC#ecs');
      expect(response.Items.map((i) => i.sk)).toContain('ENV#staging#SVC#alb');
    });
  });

  describe('DynamoDB Put/Get Operations — ScanResults', () => {
    const scanItem = {
      pk: 'SCAN#orphaned-resources',
      sk: `TS#${new Date().toISOString()}`,
      resources: [
        {
          resourceId: 'vol-0123456789abcdef0',
          resourceType: 'ebs-volume',
          region: 'eu-west-2',
          estimatedMonthlyCost: 2.4,
          reason: 'Unattached for 30+ days',
        },
      ],
      totalEstimatedCost: 2.4,
      scanTimestamp: new Date().toISOString(),
    };

    it('should successfully store scan results', async () => {
      const response = await docClient.send(
        new PutCommand({
          TableName: SCAN_TABLE,
          Item: scanItem,
        })
      );
      expect(response.$metadata.httpStatusCode).toBe(200);
    });

    it('should retrieve scan results with nested resource data', async () => {
      const response = await docClient.send(
        new GetCommand({
          TableName: SCAN_TABLE,
          Key: { pk: scanItem.pk, sk: scanItem.sk },
        })
      );

      expect(response.Item).toBeDefined();
      expect(response.Item.resources).toHaveLength(1);
      expect(response.Item.resources[0].resourceId).toBe('vol-0123456789abcdef0');
      expect(response.Item.resources[0].estimatedMonthlyCost).toBe(2.4);
      expect(response.Item.totalEstimatedCost).toBe(2.4);
    });
  });

  describe('DynamoDB Put/Get Operations — Recommendations', () => {
    const recItem = {
      pk: 'REC#scheduling',
      sk: 'RES#ecs-service/finops-api-dev',
      type: 'scheduling',
      resourceId: 'ecs-service/finops-api-dev',
      resourceType: 'ecs-service',
      action: 'Scale to 0 outside business hours',
      estimatedMonthlySavings: 8.5,
      confidence: 'high',
      createdAt: new Date().toISOString(),
    };

    it('should successfully store a recommendation', async () => {
      const response = await docClient.send(
        new PutCommand({
          TableName: RECOMMENDATIONS_TABLE,
          Item: recItem,
        })
      );
      expect(response.$metadata.httpStatusCode).toBe(200);
    });

    it('should retrieve recommendation with all fields intact', async () => {
      const response = await docClient.send(
        new GetCommand({
          TableName: RECOMMENDATIONS_TABLE,
          Key: { pk: recItem.pk, sk: recItem.sk },
        })
      );

      expect(response.Item).toBeDefined();
      expect(response.Item.type).toBe('scheduling');
      expect(response.Item.action).toBe('Scale to 0 outside business hours');
      expect(response.Item.estimatedMonthlySavings).toBe(8.5);
      expect(response.Item.confidence).toBe('high');
    });
  });
});

describe('LocalStack Integration — FinOps API Connectivity', () => {
  it('should be able to create a DynamoDB client pointing to LocalStack', () => {
    // Verifies that the DynamoDB client can be instantiated with LocalStack config
    expect(dynamoClient).toBeDefined();
    expect(docClient).toBeDefined();
  });

  it('should handle non-existent table gracefully', async () => {
    await expect(
      docClient.send(
        new GetCommand({
          TableName: 'non-existent-table',
          Key: { pk: 'test', sk: 'test' },
        })
      )
    ).rejects.toThrow();
  });

  it('should handle non-existent item gracefully (returns undefined)', async () => {
    const response = await docClient.send(
      new GetCommand({
        TableName: COST_TABLE,
        Key: { pk: 'NON_EXISTENT#key', sk: 'NOT_HERE#123' },
      })
    );

    expect(response.Item).toBeUndefined();
  });
});
