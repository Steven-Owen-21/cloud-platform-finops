import { describe, it, expect } from 'vitest';
import config from '../../src/utils/config.mjs';

describe('Config', () => {
  it('should export an object with the expected shape', () => {
    expect(config).toHaveProperty('port');
    expect(config).toHaveProperty('nodeEnv');
    expect(config).toHaveProperty('awsRegion');
    expect(config).toHaveProperty('logLevel');
    expect(config).toHaveProperty('dynamodb');
    expect(config.dynamodb).toHaveProperty('tableCostData');
    expect(config.dynamodb).toHaveProperty('tableScanResults');
    expect(config.dynamodb).toHaveProperty('tableRecommendations');
  });

  it('should have numeric port value', () => {
    expect(typeof config.port).toBe('number');
    expect(config.port).toBeGreaterThan(0);
    expect(config.port).toBeLessThanOrEqual(65535);
  });

  it('should use default values when env vars are not set', () => {
    // These defaults are set since we haven't overridden them in the test environment
    // The module reads env at import time, so defaults apply for unset vars
    expect(config.awsRegion).toBe('eu-west-2');
    expect(config.dynamodb.tableCostData).toBe('finops-cost-data');
    expect(config.dynamodb.tableScanResults).toBe('finops-scan-results');
    expect(config.dynamodb.tableRecommendations).toBe('finops-recommendations');
  });

  it('should have valid nodeEnv value', () => {
    expect(['development', 'staging', 'production', 'test']).toContain(config.nodeEnv);
  });

  it('should have valid logLevel value', () => {
    expect(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).toContain(config.logLevel);
  });
});
