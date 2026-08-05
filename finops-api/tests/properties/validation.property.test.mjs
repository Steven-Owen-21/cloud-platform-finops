/**
 * Property 8: Request Parameter Validation
 *
 * For any request with invalid parameters (malformed period format), the FinOps API
 * SHALL return HTTP 400 with an error response containing a descriptive error code
 * and message.
 *
 * **Validates: Requirements 11.6**
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { validatePeriod } from '../../src/middleware/validation.mjs';
import { AppError } from '../../src/middleware/errorHandler.mjs';

/**
 * Generator for strings that do NOT match YYYY-MM format.
 * We generate various invalid period strings and filter out
 * any that accidentally match the valid pattern.
 */
const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const invalidPeriodArb = fc.oneof(
  // Random strings
  fc.string({ minLength: 1, maxLength: 20 }).filter((s) => !PERIOD_REGEX.test(s)),
  // Wrong separators
  fc.tuple(fc.integer({ min: 1900, max: 2100 }), fc.integer({ min: 1, max: 12 })).map(
    ([y, m]) => `${y}/${String(m).padStart(2, '0')}`
  ),
  // Invalid month (00, 13-99)
  fc.tuple(fc.integer({ min: 1900, max: 2100 }), fc.oneof(fc.constant('00'), fc.constant('13'), fc.constant('99'))).map(
    ([y, m]) => `${y}-${m}`
  ),
  // Missing leading zero on month
  fc.tuple(fc.integer({ min: 1900, max: 2100 }), fc.integer({ min: 1, max: 9 })).map(
    ([y, m]) => `${y}-${m}`
  ),
  // Too many digits in year
  fc.integer({ min: 10000, max: 99999 }).map((y) => `${y}-01`),
  // Too few digits in year
  fc.integer({ min: 100, max: 999 }).map((y) => `${y}-01`),
  // Just numbers, no dash
  fc.integer({ min: 190001, max: 210012 }).map(String),
  // Empty-ish strings
  fc.constant(' '),
  fc.constant('abcd-ef')
);

describe('Property 8: Request Parameter Validation', () => {
  it('for any invalid period string, validation rejects with 400 and descriptive error', () => {
    fc.assert(
      fc.property(invalidPeriodArb, (invalidPeriod) => {
        // Skip if accidentally valid (shouldn't happen with our generators, but safety net)
        if (PERIOD_REGEX.test(invalidPeriod)) return;

        const req = { query: { period: invalidPeriod } };
        const res = {};
        const next = () => {
          throw new Error('next() should not be called for invalid input');
        };

        // validatePeriod should throw an AppError
        let thrownError;
        try {
          validatePeriod(req, res, next);
          // If we get here, next() was called which means validation passed incorrectly
          throw new Error(`Validation should have rejected period: "${invalidPeriod}"`);
        } catch (err) {
          thrownError = err;
        }

        // Verify it's an AppError with correct properties
        expect(thrownError).toBeInstanceOf(AppError);
        expect(thrownError.statusCode).toBe(400);
        expect(thrownError.code).toBe('VALIDATION_ERROR');
        expect(typeof thrownError.message).toBe('string');
        expect(thrownError.message.length).toBeGreaterThan(0);
        expect(thrownError.details).toBeDefined();
        expect(thrownError.details.field).toBe('period');
        expect(thrownError.details.received).toBe(invalidPeriod);
      }),
      { numRuns: 100 }
    );
  });

  it('for any valid YYYY-MM period, validation passes and calls next()', () => {
    const validPeriodArb = fc.tuple(
      fc.integer({ min: 1900, max: 2100 }),
      fc.integer({ min: 1, max: 12 })
    ).map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

    fc.assert(
      fc.property(validPeriodArb, (validPeriod) => {
        const req = { query: { period: validPeriod } };
        const res = {};
        let nextCalled = false;
        const next = () => { nextCalled = true; };

        validatePeriod(req, res, next);

        expect(nextCalled).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});
