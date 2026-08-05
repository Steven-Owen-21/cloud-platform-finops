/**
 * Recommendation Service — business logic for cost optimisation recommendations.
 * Queries Recommendations DynamoDB table and calculates aggregate savings.
 */

import { queryItems } from '../data/dynamoClient.mjs';
import config from '../utils/config.mjs';

/**
 * Get all cost optimisation recommendations.
 * @param {object} [options] - Optional configuration.
 * @param {object} [options.docClient] - DynamoDB DocumentClient override for testing.
 * @returns {Promise<{ recommendations: Array, totalPotentialSavings: number, generatedAt: string|null }>}
 */
export async function getRecommendations(options = {}) {
  const queryOptions = options.docClient ? { docClient: options.docClient } : {};

  const items = await queryItems(
    config.dynamodb.tableRecommendations,
    'PK = :pk',
    { ':pk': 'REC#rightsizing' },
    queryOptions
  );

  if (items.length === 0) {
    return {
      recommendations: [],
      totalPotentialSavings: 0,
      generatedAt: null
    };
  }

  const totalPotentialSavings = items.reduce(
    (sum, item) => sum + (item.estimatedMonthlySavings || 0),
    0
  );

  const generatedAt = items.reduce((latest, item) => {
    if (!latest) return item.createdAt;
    return item.createdAt > latest ? item.createdAt : latest;
  }, null);

  return {
    recommendations: items,
    totalPotentialSavings,
    generatedAt
  };
}
