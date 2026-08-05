import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  createClient,
  getItem,
  putItem,
  queryItems,
  isThrottlingError,
  isConnectionError,
  executeWithRetry
} from '../../src/data/dynamoClient.mjs';
import { AppError } from '../../src/middleware/errorHandler.mjs';

/**
 * Creates a mock DynamoDB DocumentClient that returns the given response
 * or throws the given error.
 */
function createMockDocClient(responseOrError) {
  return {
    send: typeof responseOrError === 'function'
      ? responseOrError
      : responseOrError instanceof Error
        ? vi.fn().mockRejectedValue(responseOrError)
        : vi.fn().mockResolvedValue(responseOrError)
  };
}

describe('dynamoClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('createClient', () => {
    it('should create a docClient and rawClient', () => {
      const { docClient, rawClient } = createClient({ region: 'eu-west-2' });
      expect(docClient).toBeDefined();
      expect(rawClient).toBeDefined();
    });

    it('should accept an endpoint option for DynamoDB Local', () => {
      const { docClient, rawClient } = createClient({
        endpoint: 'http://localhost:8000',
        region: 'eu-west-2'
      });
      expect(docClient).toBeDefined();
      expect(rawClient).toBeDefined();
    });

    it('should accept a pre-built client for testing', () => {
      const realClient = new DynamoDBClient({ region: 'eu-west-2' });
      const { docClient } = createClient({ client: realClient });
      expect(docClient).toBeDefined();
    });
  });

  describe('isThrottlingError', () => {
    it('should identify ProvisionedThroughputExceededException', () => {
      expect(isThrottlingError({ name: 'ProvisionedThroughputExceededException' })).toBe(true);
    });

    it('should identify ThrottlingException', () => {
      expect(isThrottlingError({ name: 'ThrottlingException' })).toBe(true);
    });

    it('should identify RequestLimitExceeded by code', () => {
      expect(isThrottlingError({ code: 'RequestLimitExceeded' })).toBe(true);
    });

    it('should identify TooManyRequestsException by __type', () => {
      expect(isThrottlingError({ __type: 'TooManyRequestsException' })).toBe(true);
    });

    it('should return false for non-throttling errors', () => {
      expect(isThrottlingError({ name: 'ValidationException' })).toBe(false);
    });
  });

  describe('isConnectionError', () => {
    it('should identify NetworkError', () => {
      expect(isConnectionError({ name: 'NetworkError', message: '' })).toBe(true);
    });

    it('should identify TimeoutError', () => {
      expect(isConnectionError({ name: 'TimeoutError', message: '' })).toBe(true);
    });

    it('should identify ECONNREFUSED in message', () => {
      expect(isConnectionError({ name: '', message: 'connect ECONNREFUSED 127.0.0.1:8000' })).toBe(true);
    });

    it('should identify ETIMEDOUT in code', () => {
      expect(isConnectionError({ name: '', code: 'ETIMEDOUT', message: '' })).toBe(true);
    });

    it('should return false for non-connection errors', () => {
      expect(isConnectionError({ name: 'ValidationException', message: 'bad input', code: '' })).toBe(false);
    });
  });

  describe('executeWithRetry', () => {
    it('should return result on first success', async () => {
      const mockClient = createMockDocClient({ Item: { PK: 'test' } });
      const command = {};
      const result = await executeWithRetry(mockClient, command, 'test');
      expect(result).toEqual({ Item: { PK: 'test' } });
      expect(mockClient.send).toHaveBeenCalledTimes(1);
    });

    it('should throw AppError 503 on connection error', async () => {
      const networkError = new Error('connect ECONNREFUSED 127.0.0.1:8000');
      networkError.name = 'NetworkError';
      const mockClient = createMockDocClient(networkError);
      const command = {};

      await expect(executeWithRetry(mockClient, command, 'test'))
        .rejects.toThrow(AppError);

      try {
        await executeWithRetry(createMockDocClient(networkError), command, 'test');
      } catch (err) {
        expect(err.statusCode).toBe(503);
        expect(err.code).toBe('SERVICE_UNAVAILABLE');
      }
    });

    it('should retry on throttling errors with exponential backoff', async () => {
      const throttleError = new Error('Rate exceeded');
      throttleError.name = 'ThrottlingException';

      let callCount = 0;
      const mockClient = {
        send: vi.fn().mockImplementation(() => {
          callCount++;
          if (callCount < 3) {
            return Promise.reject(throttleError);
          }
          return Promise.resolve({ Item: { PK: 'success' } });
        })
      };

      const result = await executeWithRetry(mockClient, {}, 'test');
      expect(result).toEqual({ Item: { PK: 'success' } });
      expect(mockClient.send).toHaveBeenCalledTimes(3);
    });

    it('should throw AppError 503 after exhausting retries on throttling', async () => {
      const throttleError = new Error('Rate exceeded');
      throttleError.name = 'ThrottlingException';
      const mockClient = {
        send: vi.fn().mockRejectedValue(throttleError)
      };

      await expect(executeWithRetry(mockClient, {}, 'test'))
        .rejects.toThrow(AppError);

      try {
        await executeWithRetry(
          { send: vi.fn().mockRejectedValue(throttleError) },
          {},
          'test'
        );
      } catch (err) {
        expect(err.statusCode).toBe(503);
        expect(err.code).toBe('SERVICE_UNAVAILABLE');
      }
    });

    it('should re-throw non-retryable, non-connection errors immediately', async () => {
      const validationError = new Error('Bad request');
      validationError.name = 'ValidationException';
      const mockClient = createMockDocClient(validationError);

      await expect(executeWithRetry(mockClient, {}, 'test'))
        .rejects.toThrow('Bad request');
      expect(mockClient.send).toHaveBeenCalledTimes(1);
    });
  });

  describe('getItem', () => {
    it('should return item when found', async () => {
      const mockDocClient = createMockDocClient({ Item: { PK: 'COST#2024-01', SK: 'ENV#dev', amount: 5 } });

      const result = await getItem('finops-cost-data', { PK: 'COST#2024-01', SK: 'ENV#dev' }, { docClient: mockDocClient });
      expect(result).toEqual({ PK: 'COST#2024-01', SK: 'ENV#dev', amount: 5 });
    });

    it('should return null when item not found', async () => {
      const mockDocClient = createMockDocClient({ Item: undefined });

      const result = await getItem('finops-cost-data', { PK: 'MISSING' }, { docClient: mockDocClient });
      expect(result).toBeNull();
    });

    it('should throw AppError 503 on connection failure', async () => {
      const error = new Error('ECONNREFUSED');
      error.name = 'NetworkError';
      const mockDocClient = createMockDocClient(error);

      await expect(
        getItem('finops-cost-data', { PK: 'COST#2024-01' }, { docClient: mockDocClient })
      ).rejects.toMatchObject({ statusCode: 503, code: 'SERVICE_UNAVAILABLE' });
    });
  });

  describe('putItem', () => {
    it('should successfully put an item', async () => {
      const mockDocClient = createMockDocClient({ $metadata: { httpStatusCode: 200 } });

      const result = await putItem(
        'finops-cost-data',
        { PK: 'COST#2024-01', SK: 'ENV#dev', amount: 10 },
        { docClient: mockDocClient }
      );
      expect(result.$metadata.httpStatusCode).toBe(200);
    });

    it('should throw AppError 503 on connection failure', async () => {
      const error = new Error('Connection timed out');
      error.name = 'TimeoutError';
      const mockDocClient = createMockDocClient(error);

      await expect(
        putItem('finops-cost-data', { PK: 'TEST' }, { docClient: mockDocClient })
      ).rejects.toMatchObject({ statusCode: 503, code: 'SERVICE_UNAVAILABLE' });
    });
  });

  describe('queryItems', () => {
    it('should return items matching key condition', async () => {
      const items = [
        { PK: 'COST#2024-01', SK: 'ENV#dev#SVC#ecs', amount: 3 },
        { PK: 'COST#2024-01', SK: 'ENV#dev#SVC#dynamodb', amount: 1 }
      ];
      const mockDocClient = createMockDocClient({ Items: items });

      const result = await queryItems(
        'finops-cost-data',
        'PK = :pk',
        { ':pk': 'COST#2024-01' },
        { docClient: mockDocClient }
      );
      expect(result).toEqual(items);
    });

    it('should return empty array when no items match', async () => {
      const mockDocClient = createMockDocClient({ Items: undefined });

      const result = await queryItems(
        'finops-cost-data',
        'PK = :pk',
        { ':pk': 'COST#2099-12' },
        { docClient: mockDocClient }
      );
      expect(result).toEqual([]);
    });

    it('should pass optional parameters (indexName, limit, scanForward)', async () => {
      const mockDocClient = { send: vi.fn().mockResolvedValue({ Items: [] }) };

      await queryItems(
        'finops-cost-data',
        'PK = :pk',
        { ':pk': 'COST#2024-01' },
        {
          docClient: mockDocClient,
          indexName: 'GSI1',
          limit: 10,
          scanForward: false,
          expressionNames: { '#s': 'status' }
        }
      );

      const sentCommand = mockDocClient.send.mock.calls[0][0];
      expect(sentCommand.input.IndexName).toBe('GSI1');
      expect(sentCommand.input.Limit).toBe(10);
      expect(sentCommand.input.ScanIndexForward).toBe(false);
      expect(sentCommand.input.ExpressionAttributeNames).toEqual({ '#s': 'status' });
    });

    it('should throw AppError 503 on connection failure', async () => {
      const error = new Error('ECONNREFUSED');
      error.code = 'ECONNREFUSED';
      const mockDocClient = createMockDocClient(error);

      await expect(
        queryItems('finops-cost-data', 'PK = :pk', { ':pk': 'TEST' }, { docClient: mockDocClient })
      ).rejects.toMatchObject({ statusCode: 503, code: 'SERVICE_UNAVAILABLE' });
    });
  });
});
