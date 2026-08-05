/**
 * Orphaned Resource Scanner Lambda Handler.
 * Triggered by EventBridge schedule to identify unused AWS resources,
 * estimate their costs, store results in DynamoDB, and alert via SNS.
 */

import { EC2Client } from '@aws-sdk/client-ec2';
import { ElasticLoadBalancingV2Client } from '@aws-sdk/client-elastic-load-balancing-v2';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { SNSClient } from '@aws-sdk/client-sns';

import {
  getUnattachedVolumes,
  getUnassociatedElasticIps,
  getIdleLoadBalancers
} from './resourceClassifier.mjs';
import { estimateMonthlyCost } from './costEstimator.mjs';
import { formatScanResults, publishToSNS } from './notifier.mjs';

const REGION = process.env.AWS_REGION || 'eu-west-2';
const TABLE_NAME = process.env.SCAN_RESULTS_TABLE || 'ScanResults';
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN || '';

/**
 * Lambda handler for orphaned resource scanning.
 * Accepts optional client overrides for testability.
 *
 * @param {object} event — EventBridge scheduled event
 * @param {object} [context] — Lambda context
 * @param {object} [clients] — Optional client overrides for testing
 * @returns {Promise<object>} Scan summary
 */
export async function handler(event, context, clients = {}) {
  const ec2Client = clients.ec2Client || new EC2Client({ region: REGION });
  const elbClient = clients.elbClient || new ElasticLoadBalancingV2Client({ region: REGION });
  const dynamoClient = clients.dynamoClient || DynamoDBDocumentClient.from(
    new DynamoDBClient({ region: REGION })
  );
  const snsClient = clients.snsClient || new SNSClient({ region: REGION });
  const topicArn = clients.topicArn || SNS_TOPIC_ARN;
  const tableName = clients.tableName || TABLE_NAME;

  const scanTimestamp = new Date().toISOString();

  // 1. Scan all three resource types
  const [volumes, elasticIps, loadBalancers] = await Promise.all([
    getUnattachedVolumes(ec2Client),
    getUnassociatedElasticIps(ec2Client),
    getIdleLoadBalancers(elbClient)
  ]);

  // 2. Estimate costs for each orphaned resource
  const allResources = [...volumes, ...elasticIps, ...loadBalancers];
  const resourcesWithCosts = allResources.map((resource) => ({
    resourceId: resource.resourceId,
    resourceType: resource.resourceType,
    region: resource.region,
    estimatedMonthlyCost: estimateMonthlyCost(resource),
    reason: resource.reason
  }));

  const totalEstimatedCost = resourcesWithCosts.reduce(
    (sum, r) => sum + r.estimatedMonthlyCost,
    0
  );

  // 3. Build result object matching ScanResults DynamoDB schema
  const scanResult = {
    PK: 'SCAN#orphaned-resources',
    SK: `TS#${scanTimestamp}`,
    resources: resourcesWithCosts,
    totalEstimatedCost,
    scanTimestamp
  };

  // 4. Store in DynamoDB
  await dynamoClient.send(
    new PutCommand({
      TableName: tableName,
      Item: scanResult
    })
  );

  // 5. If resources found, publish alert to SNS
  if (resourcesWithCosts.length > 0 && topicArn) {
    const message = formatScanResults(resourcesWithCosts);
    await publishToSNS(snsClient, topicArn, message);
  }

  // 6. Return summary
  return {
    statusCode: 200,
    body: {
      message: `Scan complete. Found ${resourcesWithCosts.length} orphaned resource(s).`,
      totalEstimatedMonthlyCost: totalEstimatedCost,
      resourceCount: resourcesWithCosts.length,
      scanTimestamp
    }
  };
}
