/**
 * Property 6: Cost Summary API Aggregation
 *
 * For any set of cost records stored for a given period, the aggregation logic
 * SHALL return a response where `total` equals the sum of all stored amounts,
 * `byEnvironment` contains correct sums per environment, and `byService` contains
 * correct sums per service.
 *
 * **Validates: Requirements 11.2**
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { aggregateCosts } from '../../src/services/costService.mjs';

// Arbitraries for cost record generation
const environmentArb = fc.oneof(
  fc.constant('dev'),
  fc.constant('staging'),
  fc.constant('production'),
  fc.constant('sandbox')
);

const serviceArb = fc.oneof(
  fc.constant('ecs'),
  fc.constant('dynamodb'),
  fc.constant('alb'),
  fc.constant('lambda'),
  fc.constant('s3'),
  fc.constant('other')
);

const costRecordArb = fc.record({
  amount: fc.double({ min: 0, max: 100000, noNaN: true, noDefaultInfinity: true }),
  environment: environmentArb,
  service: serviceArb
});

const costRecordsArb = fc.array(costRecordArb, { minLength: 0, maxLength: 50 });

describe('Property 6: Cost Summary API Aggregation', () => {
  it('total equals the sum of all amounts', () => {
    fc.assert(
      fc.property(costRecordsArb, (records) => {
        const result = aggregateCosts(records);
        const expectedTotal = records.reduce((sum, r) => sum + (r.amount || 0), 0);

        // Use approximate equality for floating point
        expect(result.total).toBeCloseTo(expectedTotal, 10);
      }),
      { numRuns: 100 }
    );
  });

  it('byEnvironment keys match unique environments in the input', () => {
    fc.assert(
      fc.property(costRecordsArb, (records) => {
        const result = aggregateCosts(records);
        const expectedEnvs = new Set(records.map((r) => r.environment).filter(Boolean));

        expect(new Set(Object.keys(result.byEnvironment))).toEqual(expectedEnvs);
      }),
      { numRuns: 100 }
    );
  });

  it('byService keys match unique services in the input', () => {
    fc.assert(
      fc.property(costRecordsArb, (records) => {
        const result = aggregateCosts(records);
        const expectedServices = new Set(records.map((r) => r.service).filter(Boolean));

        expect(new Set(Object.keys(result.byService))).toEqual(expectedServices);
      }),
      { numRuns: 100 }
    );
  });

  it('byEnvironment sums are mathematically correct per environment', () => {
    fc.assert(
      fc.property(costRecordsArb, (records) => {
        const result = aggregateCosts(records);

        // Independently compute expected per-environment totals
        const expected = {};
        for (const r of records) {
          if (r.environment) {
            expected[r.environment] = (expected[r.environment] || 0) + (r.amount || 0);
          }
        }

        for (const env of Object.keys(expected)) {
          expect(result.byEnvironment[env]).toBeCloseTo(expected[env], 10);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('byService sums are mathematically correct per service', () => {
    fc.assert(
      fc.property(costRecordsArb, (records) => {
        const result = aggregateCosts(records);

        // Independently compute expected per-service totals
        const expected = {};
        for (const r of records) {
          if (r.service) {
            expected[r.service] = (expected[r.service] || 0) + (r.amount || 0);
          }
        }

        for (const svc of Object.keys(expected)) {
          expect(result.byService[svc]).toBeCloseTo(expected[svc], 10);
        }
      }),
      { numRuns: 100 }
    );
  });
});
