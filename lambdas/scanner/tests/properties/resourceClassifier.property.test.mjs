import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { classifyResources } from '../../src/resourceClassifier.mjs';
import { formatScanAlert } from '../../src/notifier.mjs';

/**
 * Property 2: Orphaned Resource Classification
 * **Validates: Requirements 9.5**
 *
 * For any set of resource descriptions (EBS volumes, Elastic IPs),
 * the scanner identifies exactly those resources that are unattached/unused
 * and excludes all resources that are currently in use.
 */
describe('Property 2: Orphaned Resource Classification', () => {
  // Generator: EBS volume with random state
  const volumeArb = fc.record({
    volumeId: fc.string({ minLength: 1, maxLength: 30 }).map((s) => `vol-${s.replace(/\s/g, 'x')}`),
    state: fc.oneof(fc.constant('available'), fc.constant('in-use'))
  });

  // Generator: Elastic IP with optional associationId
  const elasticIpArb = fc.record({
    allocationId: fc.string({ minLength: 1, maxLength: 30 }).map((s) => `eipalloc-${s.replace(/\s/g, 'x')}`),
    associationId: fc.oneof(
      fc.constant(null),
      fc.string({ minLength: 1, maxLength: 30 }).map((s) => `eipassoc-${s.replace(/\s/g, 'x')}`)
    )
  });

  it('classifies all volumes with state="available" as orphaned', () => {
    fc.assert(
      fc.property(fc.array(volumeArb, { minLength: 0, maxLength: 50 }), (volumes) => {
        const result = classifyResources({ volumes, elasticIps: [], loadBalancers: [] });

        const expectedOrphaned = volumes.filter((v) => v.state === 'available');
        const expectedInUse = volumes.filter((v) => v.state === 'in-use');

        // Every available volume is in orphaned set
        expect(result.orphanedVolumes).toHaveLength(expectedOrphaned.length);
        for (const vol of expectedOrphaned) {
          expect(result.orphanedVolumes).toContainEqual(vol);
        }

        // No in-use volume appears in orphaned set
        for (const vol of expectedInUse) {
          expect(result.orphanedVolumes).not.toContainEqual(vol);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('classifies all EIPs with associationId=null as orphaned', () => {
    fc.assert(
      fc.property(fc.array(elasticIpArb, { minLength: 0, maxLength: 50 }), (elasticIps) => {
        const result = classifyResources({ volumes: [], elasticIps, loadBalancers: [] });

        const expectedOrphaned = elasticIps.filter((eip) => !eip.associationId);
        const expectedInUse = elasticIps.filter((eip) => eip.associationId);

        // Every unassociated EIP is in orphaned set
        expect(result.orphanedElasticIps).toHaveLength(expectedOrphaned.length);
        for (const eip of expectedOrphaned) {
          expect(result.orphanedElasticIps).toContainEqual(eip);
        }

        // No associated EIP appears in orphaned set
        for (const eip of expectedInUse) {
          expect(result.orphanedElasticIps).not.toContainEqual(eip);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('combined classification: volumes and EIPs together', () => {
    fc.assert(
      fc.property(
        fc.array(volumeArb, { minLength: 0, maxLength: 30 }),
        fc.array(elasticIpArb, { minLength: 0, maxLength: 30 }),
        (volumes, elasticIps) => {
          const result = classifyResources({ volumes, elasticIps, loadBalancers: [] });

          // Volume classification is independent of EIP input
          const orphanedVolumeCount = volumes.filter((v) => v.state === 'available').length;
          expect(result.orphanedVolumes).toHaveLength(orphanedVolumeCount);

          // EIP classification is independent of volume input
          const orphanedEipCount = elasticIps.filter((eip) => !eip.associationId).length;
          expect(result.orphanedElasticIps).toHaveLength(orphanedEipCount);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Property 3: Notification Message Completeness (scanner alerts)
 * **Validates: Requirements 9.6**
 *
 * For any scan results, the alert message contains all resource IDs
 * and cost estimates.
 */
describe('Property 3: Notification Message Completeness', () => {
  // Generator: orphaned resource objects
  const orphanedResourceArb = fc.record({
    resourceId: fc.string({ minLength: 1, maxLength: 30 }).map((s) => `res-${s.replace(/\s/g, 'x')}`),
    resourceType: fc.oneof(
      fc.constant('ebs-volume'),
      fc.constant('elastic-ip'),
      fc.constant('alb')
    ),
    estimatedMonthlyCost: fc.double({ min: 0.01, max: 9999.99, noNaN: true, noDefaultInfinity: true }),
    reason: fc.string({ minLength: 1, maxLength: 50 })
  });

  it('alert message contains every resourceId', () => {
    fc.assert(
      fc.property(
        fc.array(orphanedResourceArb, { minLength: 1, maxLength: 20 }),
        (resources) => {
          const message = formatScanAlert(resources);

          for (const resource of resources) {
            expect(message).toContain(resource.resourceId);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('alert message contains every estimatedMonthlyCost value', () => {
    fc.assert(
      fc.property(
        fc.array(orphanedResourceArb, { minLength: 1, maxLength: 20 }),
        (resources) => {
          const message = formatScanAlert(resources);

          for (const resource of resources) {
            // The cost is formatted with .toFixed(2) in the implementation
            const formattedCost = resource.estimatedMonthlyCost.toFixed(2);
            expect(message).toContain(formattedCost);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
