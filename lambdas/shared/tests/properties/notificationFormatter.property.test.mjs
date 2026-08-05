import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  formatDeploymentNotification,
  formatPipelineNotification,
  formatScannerAlert,
} from '../../src/notificationFormatter.mjs';

/**
 * Property 3: Notification Message Completeness
 *
 * For any notification event (deployment result, pipeline completion, or scanner alert),
 * the formatted notification message SHALL contain all required fields for that event type.
 *
 * **Validates: Requirements 9.6, 10.2, 10.4**
 */
describe('Feature: cloud-platform-finops, Property 3: Notification Message Completeness', () => {
  it('deployment notification contains environment, commitSha, and status', () => {
    fc.assert(
      fc.property(
        fc.record({
          environment: fc.constantFrom('dev', 'staging', 'production'),
          commitSha: fc.hexaString({ minLength: 7, maxLength: 40 }),
          status: fc.constantFrom('success', 'failure', 'rollback'),
          timestamp: fc.date().map((d) => d.toISOString()),
        }),
        (event) => {
          const result = formatDeploymentNotification(event);

          // Output text must contain environment, commitSha, and status-related info
          expect(result.text).toContain(event.environment);
          expect(result.text).toContain(event.commitSha);
          // Status is mapped to a label (Success/Failure) — verify status presence
          const expectedLabel = event.status === 'success' ? 'Success' : 'Failure';
          expect(result.text).toContain(expectedLabel);

          // Blocks must also contain the required fields
          const blockText = JSON.stringify(result.blocks);
          expect(blockText).toContain(event.environment);
          expect(blockText).toContain(event.commitSha);
          expect(blockText).toContain(expectedLabel);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('pipeline notification contains status, duration, and runLink', () => {
    fc.assert(
      fc.property(
        fc.record({
          status: fc.constantFrom('pass', 'fail'),
          duration: fc.integer({ min: 0, max: 86400 }),
          runLink: fc.webUrl(),
          workflow: fc.string({ minLength: 1, maxLength: 30 }).map((s) => s.replace(/\s/g, 'x') || 'ci'),
        }),
        (event) => {
          const result = formatPipelineNotification(event);

          // Status mapped to label
          const expectedLabel = event.status === 'pass' ? 'Passed' : 'Failed';
          expect(result.text).toContain(expectedLabel);

          // Duration must appear in output as formatted time or raw number
          const durationStr = String(event.duration);
          const textContainsDuration =
            result.text.includes(durationStr) ||
            result.text.includes(`${Math.floor(event.duration / 60)}m`) ||
            result.text.includes(`${event.duration}s`);
          expect(textContainsDuration).toBe(true);

          // Run link must appear in output
          expect(result.text).toContain(event.runLink);

          // Blocks must also contain the required fields
          const blockText = JSON.stringify(result.blocks);
          expect(blockText).toContain(expectedLabel);
          expect(blockText).toContain(event.runLink);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('scanner alert contains every resourceId and every cost value', () => {
    const resourceArb = fc.record({
      resourceId: fc.hexaString({ minLength: 3, maxLength: 20 }).map(
        (s) => `res-${s}`
      ),
      resourceType: fc.constantFrom('ebs-volume', 'elastic-ip', 'alb'),
      estimatedMonthlyCost: fc.float({ min: Math.fround(0.01), max: Math.fround(9999), noNaN: true }),
    });

    fc.assert(
      fc.property(
        fc.array(resourceArb, { minLength: 1, maxLength: 10 }),
        (resources) => {
          const totalEstimatedCost = resources.reduce(
            (sum, r) => sum + r.estimatedMonthlyCost,
            0
          );
          const event = {
            resources,
            totalEstimatedCost,
            scanTimestamp: new Date().toISOString(),
          };

          const result = formatScannerAlert(event);

          // Every resourceId must appear in the output text
          for (const resource of resources) {
            expect(result.text).toContain(resource.resourceId);
            // Every cost value must appear formatted (toFixed(2))
            expect(result.text).toContain(resource.estimatedMonthlyCost.toFixed(2));
          }

          // Blocks must also contain every resourceId and cost
          const blockText = JSON.stringify(result.blocks);
          for (const resource of resources) {
            expect(blockText).toContain(resource.resourceId);
            expect(blockText).toContain(resource.estimatedMonthlyCost.toFixed(2));
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
