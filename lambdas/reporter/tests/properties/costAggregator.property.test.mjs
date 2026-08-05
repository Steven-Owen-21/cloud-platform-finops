/**
 * Property-Based Tests for Cost Report Aggregation
 * Feature: cloud-platform-finops, Property 4: Cost Report Aggregation
 *
 * Validates: Requirements 9.8
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { aggregateCostData } from '../../src/costAggregator.mjs';

/**
 * Generator for cost entries with realistic constraints.
 * Amounts are finite doubles, environments and services are non-empty alpha strings.
 */
const costEntryArb = fc.record({
  amount: fc.double({ min: -1e6, max: 1e6, noNaN: true, noDefaultInfinity: true }),
  environment: fc.stringOf(fc.constantFrom('dev', 'staging', 'production', 'sandbox', 'qa'), { minLength: 1 }),
  service: fc.stringOf(fc.constantFrom('ecs', 'dynamodb', 'alb', 's3', 'lambda', 'cloudwatch'), { minLength: 1 }),
  period: fc.constantFrom('2024-01', '2024-02', '2024-03', '2024-06', '2024-12')
});

const costEntriesArb = fc.array(costEntryArb, { minLength: 0, maxLength: 50 });

describe('Property 4: Cost Report Aggregation', () => {
  it('total equals sum of all entry amounts (approximately, for floating point)', () => {
    fc.assert(
      fc.property(costEntriesArb, (entries) => {
        const result = aggregateCostData(entries);
        const expectedTotal = entries.reduce((sum, e) => sum + (e.amount || 0), 0);
        expect(result.total).toBeCloseTo(expectedTotal, 5);
      }),
      { numRuns: 100 }
    );
  });

  it('every unique environment in input appears as a key in result.byEnvironment', () => {
    fc.assert(
      fc.property(costEntriesArb, (entries) => {
        const result = aggregateCostData(entries);
        const expectedEnvironments = new Set(
          entries.filter(e => e.environment).map(e => e.environment)
        );
        for (const env of expectedEnvironments) {
          expect(result.byEnvironment).toHaveProperty(env);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('every unique service in input appears as a key in result.byService', () => {
    fc.assert(
      fc.property(costEntriesArb, (entries) => {
        const result = aggregateCostData(entries);
        const expectedServices = new Set(
          entries.filter(e => e.service).map(e => e.service)
        );
        for (const svc of expectedServices) {
          expect(result.byService).toHaveProperty(svc);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('per-environment sums equal the actual sum of entries for that environment', () => {
    fc.assert(
      fc.property(costEntriesArb, (entries) => {
        const result = aggregateCostData(entries);
        const envSums = {};
        for (const entry of entries) {
          if (entry.environment) {
            envSums[entry.environment] = (envSums[entry.environment] || 0) + (entry.amount || 0);
          }
        }
        for (const [env, expectedSum] of Object.entries(envSums)) {
          expect(result.byEnvironment[env]).toBeCloseTo(expectedSum, 5);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('per-service sums equal the actual sum of entries for that service', () => {
    fc.assert(
      fc.property(costEntriesArb, (entries) => {
        const result = aggregateCostData(entries);
        const svcSums = {};
        for (const entry of entries) {
          if (entry.service) {
            svcSums[entry.service] = (svcSums[entry.service] || 0) + (entry.amount || 0);
          }
        }
        for (const [svc, expectedSum] of Object.entries(svcSums)) {
          expect(result.byService[svc]).toBeCloseTo(expectedSum, 5);
        }
      }),
      { numRuns: 100 }
    );
  });
});
