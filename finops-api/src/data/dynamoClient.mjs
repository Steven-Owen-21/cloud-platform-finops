/**
 * DynamoDB DocumentClient with connection error handling and retry logic.
 * Provides helper functions for get, put, and query operations.
 *
 * Supports:
 * - Configurable client injection for testing
 * - DYNAMODB_ENDPOINT env var for DynamoDB Local
 * - Exponential backoff retry for throttling errors (3 attempts)
 * - ServiceUnavailableError (503) on connection failures
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand
} from '@aws-sdk/lib-dynamodb';
import config from '../utils/config.mjs';
import logger from '../utils/logger.mjs';
import { AppError } from '../middleware/errorHandler.mjs';

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 100;

/**
 * Determine if an error is a transient throttling error eligible for retry.
 */
function isThrottlingError(error) {
  const throttleCodes = [
    'ProvisionedThroughputExceededException',
    'ThrottlingException',
    'RequestLimitExceeded',
    'TooManyRequestsException'
  ];
  return (
    throttleCodes.includes(error.name) ||
    throttleCodes.includes(error.code) ||
    throttleCodes.includes(error.__type)
  );
}

/**
 * Determine if an error is a network/connection error warranting a 503 response.
 */
function isConnectionError(error) {
  const connectionIndicators = [
    'NetworkError',
    'TimeoutError',
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'NetworkingError',
    'UnknownEndpoint'
  ];
  const errorString = `${error.name || ''} ${error.code || ''} ${error.message || ''}`;
  return connectionIndicators.some((indicator) => errorString.includes(indicator));
}

/**
 * Sleep for a given number of milliseconds.
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Execute a DynamoDB command with exponential backoff retry for throttling errors.
 * Throws ServiceUnavailableError (AppError 503) on connection failures.
 */
async function executeWithRetry(docClient, command, operation) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await docClient.send(command);
      return result;
    } catch (error) {
      lastError = error;

      if (isConnectionError(error)) {
        logger.error(
          { operation, error: error.message, attempt },
          'DynamoDB connection failure'
        );
        throw new AppError(
          503,
          'SERVICE_UNAVAILABLE',
          'Database service is currently unavailable'
        );
      }

      if (isThrottlingError(error) && attempt < MAX_RETRIES) {
        const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
        logger.warn(
          { operation, attempt, nextRetryMs: delay, error: error.name },
          'DynamoDB throttled, retrying'
        );
        await sleep(delay);
        continue;
      }

      // Non-retryable error or final attempt exhausted
      break;
    }
  }

  // If we've exhausted retries on throttling, return 503
  if (isThrottlingError(lastError)) {
    logger.error(
      { operation, maxRetries: MAX_RETRIES, error: lastError.name },
      'DynamoDB throttling retries exhausted'
    );
    throw new AppError(
      503,
      'SERVICE_UNAVAILABLE',
      'Database service is currently unavailable'
    );
  }

  // Re-throw unexpected errors
  throw lastError;
}

/**
 * Create a DynamoDB DocumentClient.
 * @param {object} [options] - Optional configuration for testing.
 * @param {object} [options.client] - Pre-built DynamoDBClient (for mock injection).
 * @param {string} [options.region] - AWS region override.
 * @param {string} [options.endpoint] - DynamoDB endpoint override.
 * @returns {{ docClient: DynamoDBDocumentClient, rawClient: DynamoDBClient }}
 */
export function createClient(options = {}) {
  const endpoint = options.endpoint || process.env.DYNAMODB_ENDPOINT || undefined;
  const region = options.region || config.awsRegion;

  const clientConfig = { region };
  if (endpoint) {
    clientConfig.endpoint = endpoint;
  }

  const rawClient = options.client || new DynamoDBClient(clientConfig);

  const docClient = DynamoDBDocumentClient.from(rawClient, {
    marshallOptions: {
      removeUndefinedValues: true
    }
  });

  return { docClient, rawClient };
}

// Default shared client instance (lazy-initialised)
let defaultClient = null;

function getDefaultClient() {
  if (!defaultClient) {
    defaultClient = createClient();
  }
  return defaultClient;
}

/**
 * Get a single item from DynamoDB by primary key.
 * @param {string} tableName - The DynamoDB table name.
 * @param {object} key - The primary key object (e.g., { PK: '...', SK: '...' }).
 * @param {object} [options] - Optional. Pass { docClient } to override the default client.
 * @returns {Promise<object|null>} The item, or null if not found.
 */
export async function getItem(tableName, key, options = {}) {
  const { docClient } = options.docClient ? options : getDefaultClient();

  const command = new GetCommand({
    TableName: tableName,
    Key: key
  });

  const result = await executeWithRetry(docClient, command, 'getItem');
  return result.Item || null;
}

/**
 * Put a single item into DynamoDB.
 * @param {string} tableName - The DynamoDB table name.
 * @param {object} item - The item to store.
 * @param {object} [options] - Optional. Pass { docClient } to override the default client.
 * @returns {Promise<object>} The PutCommand result.
 */
export async function putItem(tableName, item, options = {}) {
  const { docClient } = options.docClient ? options : getDefaultClient();

  const command = new PutCommand({
    TableName: tableName,
    Item: item
  });

  return executeWithRetry(docClient, command, 'putItem');
}

/**
 * Query items from DynamoDB using a KeyConditionExpression.
 * @param {string} tableName - The DynamoDB table name.
 * @param {string} keyCondition - The KeyConditionExpression (e.g., 'PK = :pk AND begins_with(SK, :prefix)').
 * @param {object} expressionValues - The ExpressionAttributeValues map.
 * @param {object} [options] - Optional query parameters.
 * @param {string} [options.indexName] - Global Secondary Index name.
 * @param {boolean} [options.scanForward] - Sort direction (default true = ascending).
 * @param {number} [options.limit] - Maximum items to return.
 * @param {object} [options.expressionNames] - ExpressionAttributeNames map.
 * @param {object} [options.docClient] - Override the default DynamoDB client.
 * @returns {Promise<object[]>} Array of matched items.
 */
export async function queryItems(tableName, keyCondition, expressionValues, options = {}) {
  const clientToUse = options.docClient ? { docClient: options.docClient } : getDefaultClient();
  const { docClient } = clientToUse;

  const params = {
    TableName: tableName,
    KeyConditionExpression: keyCondition,
    ExpressionAttributeValues: expressionValues
  };

  if (options.indexName) {
    params.IndexName = options.indexName;
  }
  if (options.scanForward !== undefined) {
    params.ScanIndexForward = options.scanForward;
  }
  if (options.limit) {
    params.Limit = options.limit;
  }
  if (options.expressionNames) {
    params.ExpressionAttributeNames = options.expressionNames;
  }

  const command = new QueryCommand(params);
  const result = await executeWithRetry(docClient, command, 'queryItems');
  return result.Items || [];
}

// Export internal helpers for testing
export { isThrottlingError, isConnectionError, executeWithRetry };
