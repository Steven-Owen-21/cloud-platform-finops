/**
 * Property 1: Business Hours Scheduling Decisions
 *
 * For any timestamp, isBusinessHours correctly identifies weekday 08:00-18:00 UTC.
 *
 * Feature: cloud-platform-finops, Property 1: Business Hours Scheduling Decisions
 *
 * Validates: Requirements 9.3, 9.4
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { isBusinessHours } from '../../src/scheduler.mjs';

/**
 * Helper: generate a Date constrained to a specific UTC hour range and day-of-week range.
 */
function dateWithConstraints({ dayRange, hourRange }) {
  return fc
    .record({
      year: fc.integer({ min: 2020, max: 2030 }),
      month: fc.integer({ min: 0, max: 11 }),
      day: fc.integer({ min: 1, max: 28 }), // safe day range for all months
      hour: fc.integer({ min: hourRange[0], max: hourRange[1] }),
      minute: fc.integer({ min: 0, max: 59 }),
      second: fc.integer({ min: 0, max: 59 }),
      ms: fc.integer({ min: 0, max: 999 })
    })
    .filter(({ year, month, day }) => {
      const d = new Date(Date.UTC(year, month, day));
      const dow = d.getUTCDay();
      return dow >= dayRange[0] && dow <= dayRange[1];
    })
    .map(({ year, month, day, hour, minute, second, ms }) =>
      new Date(Date.UTC(year, month, day, hour, minute, second, ms))
    );
}

/**
 * Helper: generate a weekend Date (Saturday=6 or Sunday=0).
 */
function weekendDate() {
  return fc
    .record({
      year: fc.integer({ min: 2020, max: 2030 }),
      month: fc.integer({ min: 0, max: 11 }),
      day: fc.integer({ min: 1, max: 28 }),
      hour: fc.integer({ min: 0, max: 23 }),
      minute: fc.integer({ min: 0, max: 59 }),
      second: fc.integer({ min: 0, max: 59 }),
      ms: fc.integer({ min: 0, max: 999 })
    })
    .filter(({ year, month, day }) => {
      const d = new Date(Date.UTC(year, month, day));
      const dow = d.getUTCDay();
      return dow === 0 || dow === 6;
    })
    .map(({ year, month, day, hour, minute, second, ms }) =>
      new Date(Date.UTC(year, month, day, hour, minute, second, ms))
    );
}

/**
 * Helper: generate a weekday Date (Mon-Fri) at any hour.
 */
function weekdayDate({ hourRange }) {
  return fc
    .record({
      year: fc.integer({ min: 2020, max: 2030 }),
      month: fc.integer({ min: 0, max: 11 }),
      day: fc.integer({ min: 1, max: 28 }),
      hour: fc.integer({ min: hourRange[0], max: hourRange[1] }),
      minute: fc.integer({ min: 0, max: 59 }),
      second: fc.integer({ min: 0, max: 59 }),
      ms: fc.integer({ min: 0, max: 999 })
    })
    .filter(({ year, month, day }) => {
      const d = new Date(Date.UTC(year, month, day));
      const dow = d.getUTCDay();
      return dow >= 1 && dow <= 5;
    })
    .map(({ year, month, day, hour, minute, second, ms }) =>
      new Date(Date.UTC(year, month, day, hour, minute, second, ms))
    );
}

describe('Property 1: Business Hours Scheduling Decisions', () => {
  it('for any weekday timestamp between 08:00-17:59 UTC, isBusinessHours returns true', () => {
    fc.assert(
      fc.property(
        weekdayDate({ hourRange: [8, 17] }),
        (date) => {
          expect(isBusinessHours(date)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('for any weekend timestamp, isBusinessHours returns false', () => {
    fc.assert(
      fc.property(
        weekendDate(),
        (date) => {
          expect(isBusinessHours(date)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('for any weekday timestamp outside 08:00-18:00 UTC, isBusinessHours returns false', () => {
    // Generate weekday dates in hours 0-7 or 18-23
    const earlyHoursArb = weekdayDate({ hourRange: [0, 7] });
    const lateHoursArb = weekdayDate({ hourRange: [18, 23] });

    fc.assert(
      fc.property(
        earlyHoursArb,
        (date) => {
          expect(isBusinessHours(date)).toBe(false);
        }
      ),
      { numRuns: 50 }
    );

    fc.assert(
      fc.property(
        lateHoursArb,
        (date) => {
          expect(isBusinessHours(date)).toBe(false);
        }
      ),
      { numRuns: 50 }
    );
  });

  it('boundary cases: 08:00:00 is IN, 17:59:59 is IN, 18:00:00 is OUT, 07:59:59 is OUT', () => {
    // Use a generated weekday to test boundaries
    fc.assert(
      fc.property(
        fc.integer({ min: 2020, max: 2030 }),
        fc.integer({ min: 0, max: 11 }),
        fc.integer({ min: 1, max: 28 }),
        (year, month, day) => {
          const d = new Date(Date.UTC(year, month, day));
          const dow = d.getUTCDay();

          // Only test on weekdays
          fc.pre(dow >= 1 && dow <= 5);

          // 08:00:00.000 — should be IN
          const at0800 = new Date(Date.UTC(year, month, day, 8, 0, 0, 0));
          expect(isBusinessHours(at0800)).toBe(true);

          // 17:59:59.999 — should be IN
          const at1759 = new Date(Date.UTC(year, month, day, 17, 59, 59, 999));
          expect(isBusinessHours(at1759)).toBe(true);

          // 18:00:00.000 — should be OUT
          const at1800 = new Date(Date.UTC(year, month, day, 18, 0, 0, 0));
          expect(isBusinessHours(at1800)).toBe(false);

          // 07:59:59.999 — should be OUT
          const at0759 = new Date(Date.UTC(year, month, day, 7, 59, 59, 999));
          expect(isBusinessHours(at0759)).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
