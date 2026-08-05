/**
 * Cost Service — business logic for cost data aggregation.
 * Queries CostData DynamoDB table and aggregates totals by environment and service.
 */

import { queryItems } from '../data/dynamoClient.mjs';
import config from '../utils/config.mjs';

/**
 * Aggregate an array of cost records into totals and breakdowns.
 * Pure function — no IO, suitable for property-based testing.
 * @param {Array<{ amount: number, environment: string, service: string }>} records
 * @returns {{ total: number, byEnvironment: object, byService: object }}
 */
export function aggregateCosts(records) {
  let total = 0;
  const byEnvironment = {};
  const byService = {};

  for (const record of records) {
    const amount = record.amount || 0;
    total += amount;

    if (record.environment) {
      byEnvironment[record.environment] = (byEnvironment[record.environment] || 0) + amount;
    }

    if (record.service) {
      byService[record.service] = (byService[record.service] || 0) + amount;
    }
  }

  return { total, byEnvironment, byService };
}

/**
 * Get cost summary for a given billing period.
 * @param {string} period - The billing period in YYYY-MM format.
 * @param {object} [options] - Optional configuration.
 * @param {object} [options.docClient] - DynamoDB DocumentClient override for testing.
 * @returns {Promise<{ period: string, total: number, currency: string, byEnvironment: object, byService: object }>}
 */
export async function getCostSummary(period, options = {}) {
  const queryOptions = options.docClient ? { docClient: options.docClient } : {};

  const items = await queryItems(
    config.dynamodb.tableCostData,
    'PK = :pk',
    { ':pk': `COST#${period}` },
    queryOptions
  );

  const { total, byEnvironment, byService } = aggregateCosts(items);

  return {
    period,
    total,
    currency: 'GBP',
    byEnvironment,
    byService
  };
}
