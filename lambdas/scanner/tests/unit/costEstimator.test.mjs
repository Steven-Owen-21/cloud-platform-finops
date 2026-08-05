import { describe, it, expect } from 'vitest';
import { estimateMonthlyCost } from '../../src/costEstimator.mjs';

describe('costEstimator', () => {
  it('estimates EBS volume cost based on size', () => {
    const cost = estimateMonthlyCost({ resourceType: 'ebs-volume', sizeGb: 100 });
    expect(cost).toBeCloseTo(10.0);
  });

  it('returns 0 for EBS volume with no size', () => {
    const cost = estimateMonthlyCost({ resourceType: 'ebs-volume' });
    expect(cost).toBe(0);
  });

  it('estimates Elastic IP cost as 3.65', () => {
    const cost = estimateMonthlyCost({ resourceType: 'elastic-ip' });
    expect(cost).toBe(3.65);
  });

  it('estimates ALB cost as 16.20', () => {
    const cost = estimateMonthlyCost({ resourceType: 'alb' });
    expect(cost).toBe(16.20);
  });

  it('returns 0 for unknown resource types', () => {
    const cost = estimateMonthlyCost({ resourceType: 'unknown-thing' });
    expect(cost).toBe(0);
  });
});
