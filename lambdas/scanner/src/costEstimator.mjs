/**
 * Cost Estimator — estimates monthly cost per orphaned resource.
 * Pricing based on eu-west-2 (London) region.
 */

/** gp3 price per GB/month in eu-west-2 */
const EBS_GP3_PER_GB_MONTH = 0.10;

/** Unused Elastic IP monthly cost */
const UNUSED_EIP_MONTHLY = 3.65;

/** Approximate ALB base monthly cost (hourly charge * ~730 hours) */
const ALB_BASE_MONTHLY = 16.20;

/**
 * Estimate the monthly cost of an orphaned resource.
 * @param {{resourceType: string, sizeGb?: number}} resource
 * @returns {number} Estimated monthly cost in USD
 */
export function estimateMonthlyCost(resource) {
  switch (resource.resourceType) {
    case 'ebs-volume':
      return (resource.sizeGb || 0) * EBS_GP3_PER_GB_MONTH;

    case 'elastic-ip':
      return UNUSED_EIP_MONTHLY;

    case 'alb':
      return ALB_BASE_MONTHLY;

    default:
      return 0;
  }
}
