/**
 * Cost Aggregator module — queries Cost Explorer or DynamoDB for cost data
 * and aggregates by environment and service.
 */

import { GetCostAndUsageCommand } from '@aws-sdk/client-cost-explorer';
import { QueryCommand } from '@aws-sdk/lib-dynamodb';

/**
 * Aggregate an array of cost entries into totals by environment and service.
 * Pure function — no external dependencies.
 *
 * @param {Array<{amount: number, environment: string, service: string, period: string}>} entries
 * @returns {{total: number, byEnvironment: object, byService: object}}
 */
export function aggregateCostData(entries) {
  let total = 0;
  const byEnvironment = {};
  const byService = {};
  for (const entry of entries) {
    total += entry.amount || 0;
    if (entry.environment) byEnvironment[entry.environment] = (byEnvironment[entry.environment] || 0) + (entry.amount || 0);
    if (entry.service) byService[entry.service] = (byService[entry.service] || 0) + (entry.amount || 0);
  }
  return { total, byEnvironment, byService };
}

/**
 * Query Cost Explorer for cost data grouped by service and environment tag.
 *
 * @param {import('@aws-sdk/client-cost-explorer').CostExplorerClient} ceClient - Cost Explorer client
 * @param {string} startDate - Start date in YYYY-MM-DD format
 * @param {string} endDate - End date in YYYY-MM-DD format
 * @returns {Promise<{total: number, byEnvironment: object, byService: object, period: string}>}
 */
export async function getCostsByPeriod(ceClient, startDate, endDate) {
  const response = await ceClient.send(new GetCostAndUsageCommand({
    TimePeriod: {
      Start: startDate,
      End: endDate,
    },
    Granularity: 'MONTHLY',
    Metrics: ['UnblendedCost'],
    GroupBy: [
      { Type: 'DIMENSION', Key: 'SERVICE' },
      { Type: 'TAG', Key: 'Environment' },
    ],
  }));

  const byEnvironment = {};
  const byService = {};
  let total = 0;

  for (const timePeriod of response.ResultsByTime || []) {
    for (const group of timePeriod.Groups || []) {
      const serviceName = group.Keys[0] || 'Unknown';
      const environment = group.Keys[1]?.replace('Environment$', '') || 'untagged';
      const amount = parseFloat(group.Metrics.UnblendedCost.Amount) || 0;

      total += amount;
      byService[serviceName] = (byService[serviceName] || 0) + amount;
      byEnvironment[environment] = (byEnvironment[environment] || 0) + amount;
    }
  }

  // Round values to 2 decimal places
  total = Math.round(total * 100) / 100;
  for (const key of Object.keys(byEnvironment)) {
    byEnvironment[key] = Math.round(byEnvironment[key] * 100) / 100;
  }
  for (const key of Object.keys(byService)) {
    byService[key] = Math.round(byService[key] * 100) / 100;
  }

  const period = startDate.slice(0, 7); // YYYY-MM

  return { total, byEnvironment, byService, period };
}

/**
 * Alternative: read cost data from the CostData DynamoDB table.
 * Useful when Cost Explorer is unavailable (e.g., LocalStack, new accounts).
 *
 * @param {import('@aws-sdk/lib-dynamodb').DynamoDBDocumentClient} docClient - DynamoDB Document client
 * @param {string} period - Period in YYYY-MM format
 * @returns {Promise<{total: number, byEnvironment: object, byService: object, period: string}>}
 */
export async function aggregateFromDynamoDB(docClient, period) {
  const tableName = process.env.COST_DATA_TABLE || 'CostData';

  const response = await docClient.send(new QueryCommand({
    TableName: tableName,
    KeyConditionExpression: 'PK = :pk',
    ExpressionAttributeValues: {
      ':pk': `COST#${period}`,
    },
  }));

  const byEnvironment = {};
  const byService = {};
  let total = 0;

  for (const item of response.Items || []) {
    const amount = item.amount || 0;
    const environment = item.environment || 'untagged';
    const service = item.service || 'Unknown';

    total += amount;
    byEnvironment[environment] = (byEnvironment[environment] || 0) + amount;
    byService[service] = (byService[service] || 0) + amount;
  }

  // Round values to 2 decimal places
  total = Math.round(total * 100) / 100;
  for (const key of Object.keys(byEnvironment)) {
    byEnvironment[key] = Math.round(byEnvironment[key] * 100) / 100;
  }
  for (const key of Object.keys(byService)) {
    byService[key] = Math.round(byService[key] * 100) / 100;
  }

  return { total, byEnvironment, byService, period };
}
