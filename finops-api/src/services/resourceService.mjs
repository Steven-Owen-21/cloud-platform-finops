/**
 * Resource Service — business logic for idle resource data.
 * Queries ScanResults DynamoDB table for the latest orphaned resource scan.
 */

import { queryItems } from '../data/dynamoClient.mjs';
import config from '../utils/config.mjs';

/**
 * Get the latest idle/orphaned resources from the most recent scan.
 * @param {object} [options] - Optional configuration.
 * @param {object} [options.docClient] - DynamoDB DocumentClient override for testing.
 * @returns {Promise<{ resources: Array, totalEstimatedMonthlyCost: number, scanTimestamp: string|null }>}
 */
export async function getIdleResources(options = {}) {
  const queryOptions = { scanForward: false, limit: 1 };
  if (options.docClient) {
    queryOptions.docClient = options.docClient;
  }

  const items = await queryItems(
    config.dynamodb.tableScanResults,
    'PK = :pk',
    { ':pk': 'SCAN#orphaned-resources' },
    queryOptions
  );

  if (items.length === 0) {
    return {
      resources: [],
      totalEstimatedMonthlyCost: 0,
      scanTimestamp: null
    };
  }

  const latestScan = items[0];

  return {
    resources: latestScan.resources || [],
    totalEstimatedMonthlyCost: latestScan.totalEstimatedCost || 0,
    scanTimestamp: latestScan.scanTimestamp || null
  };
}
