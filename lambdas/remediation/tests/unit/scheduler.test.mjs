import { describe, it, expect } from 'vitest';
import { isBusinessHours } from '../../src/scheduler.mjs';

describe('scheduler - isBusinessHours', () => {
  it('returns true for Monday at 08:00 UTC', () => {
    // 2024-01-15 is a Monday
    const date = new Date('2024-01-15T08:00:00Z');
    expect(isBusinessHours(date)).toBe(true);
  });

  it('returns true for Friday at 17:59 UTC', () => {
    // 2024-01-19 is a Friday
    const date = new Date('2024-01-19T17:59:00Z');
    expect(isBusinessHours(date)).toBe(true);
  });

  it('returns false for Friday at 18:00 UTC (end of business hours)', () => {
    const date = new Date('2024-01-19T18:00:00Z');
    expect(isBusinessHours(date)).toBe(false);
  });

  it('returns false for Monday at 07:59 UTC (before business hours)', () => {
    const date = new Date('2024-01-15T07:59:00Z');
    expect(isBusinessHours(date)).toBe(false);
  });

  it('returns false for Saturday at 12:00 UTC', () => {
    // 2024-01-20 is a Saturday
    const date = new Date('2024-01-20T12:00:00Z');
    expect(isBusinessHours(date)).toBe(false);
  });

  it('returns false for Sunday at 10:00 UTC', () => {
    // 2024-01-21 is a Sunday
    const date = new Date('2024-01-21T10:00:00Z');
    expect(isBusinessHours(date)).toBe(false);
  });

  it('returns true for Wednesday at 12:00 UTC (midday)', () => {
    // 2024-01-17 is a Wednesday
    const date = new Date('2024-01-17T12:00:00Z');
    expect(isBusinessHours(date)).toBe(true);
  });

  it('returns false for midnight on a weekday', () => {
    const date = new Date('2024-01-15T00:00:00Z');
    expect(isBusinessHours(date)).toBe(false);
  });
});
