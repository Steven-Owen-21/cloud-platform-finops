/**
 * Remediation Lambda — Automated ECS scaling for non-prod environments.
 *
 * Trigger: EventBridge schedule (scale-down at 18:00, scale-up at 08:00 Mon-Fri)
 * Input event: { action: 'scale-down' | 'scale-up' }
 * Output: { scaledServices: [...], action, timestamp }
 */

import { createEcsManager } from './ecsManager.mjs';
import { isBusinessHours } from './scheduler.mjs';

const CLUSTER_ARN = process.env.ECS_CLUSTER_ARN || 'arn:aws:ecs:eu-west-2:123456789012:cluster/finops-cluster';

/**
 * Lambda handler for ECS service remediation (scale-down/scale-up).
 *
 * @param {object} event - The event payload
 * @param {string} event.action - 'scale-down' or 'scale-up'
 * @param {object} context - Lambda context
 * @param {object} [deps] - Injectable dependencies for testing
 * @param {object} [deps.ecsManager] - ECS manager instance
 * @returns {Promise<object>} Summary of scaled services
 */
export async function handler(event, context, deps = {}) {
  const { action } = event;
  const timestamp = new Date().toISOString();

  console.log(JSON.stringify({
    level: 'info',
    message: 'Remediation Lambda invoked',
    action,
    timestamp,
    requestId: context?.awsRequestId || 'local',
  }));

  if (action !== 'scale-down' && action !== 'scale-up') {
    const error = `Invalid action: ${action}. Expected 'scale-down' or 'scale-up'.`;
    console.log(JSON.stringify({
      level: 'error',
      message: error,
      timestamp,
    }));
    throw new Error(error);
  }

  const ecsManager = deps.ecsManager || createEcsManager();
  const clusterArn = deps.clusterArn || CLUSTER_ARN;

  let services;
  try {
    services = await ecsManager.listNonProdServices(clusterArn);
  } catch (error) {
    console.log(JSON.stringify({
      level: 'error',
      message: 'Failed to list ECS services',
      error: error.message,
      action,
      timestamp,
    }));

    return {
      scaledServices: [],
      action,
      timestamp,
      error: error.message,
    };
  }

  if (services.length === 0) {
    console.log(JSON.stringify({
      level: 'info',
      message: 'No non-prod services found. Nothing to scale.',
      action,
      timestamp,
    }));

    return {
      scaledServices: [],
      action,
      timestamp,
    };
  }

  const scaledServices = [];

  for (const service of services) {
    const { serviceName, desiredCount: previousCount } = service;
    let newCount;

    try {
      if (action === 'scale-down') {
        newCount = 0;
      } else {
        // scale-up: restore configured desired count from SSM
        newCount = await ecsManager.getDesiredCountFromSSM(serviceName);
      }

      // Skip if already at the target count
      if (previousCount === newCount) {
        console.log(JSON.stringify({
          level: 'info',
          message: 'Service already at target count, skipping',
          serviceName,
          previousCount,
          newCount,
          action,
          timestamp,
        }));
        continue;
      }

      await ecsManager.scaleService(clusterArn, serviceName, newCount);

      console.log(JSON.stringify({
        level: 'info',
        message: 'Scaled ECS service',
        serviceName,
        previousCount,
        newCount,
        action,
        timestamp,
      }));

      scaledServices.push({
        serviceName,
        previousCount,
        newCount,
      });
    } catch (error) {
      console.log(JSON.stringify({
        level: 'error',
        message: 'Failed to scale service',
        serviceName,
        error: error.message,
        action,
        timestamp,
      }));
      // Continue with remaining services (graceful degradation)
    }
  }

  const summary = {
    scaledServices,
    action,
    timestamp,
  };

  console.log(JSON.stringify({
    level: 'info',
    message: 'Remediation complete',
    totalScaled: scaledServices.length,
    action,
    timestamp,
  }));

  return summary;
}
