/**
 * ECS Manager module — manages non-prod ECS service scaling.
 * Supports dependency injection for testability.
 */

import { ECSClient, ListServicesCommand, DescribeServicesCommand, UpdateServiceCommand } from '@aws-sdk/client-ecs';
import { SSMClient, GetParameterCommand } from '@aws-sdk/client-ssm';

/**
 * Creates an ECS manager with injectable AWS clients.
 *
 * @param {object} [options] - Optional configuration
 * @param {ECSClient} [options.ecsClient] - Injected ECS client (for testing)
 * @param {SSMClient} [options.ssmClient] - Injected SSM client (for testing)
 * @returns {object} ECS manager interface
 */
export function createEcsManager(options = {}) {
  const ecsClient = options.ecsClient || new ECSClient({});
  const ssmClient = options.ssmClient || new SSMClient({});

  return {
    listNonProdServices: (clusterArn) => listNonProdServices(ecsClient, clusterArn),
    scaleService: (clusterArn, serviceName, desiredCount) => scaleService(ecsClient, clusterArn, serviceName, desiredCount),
    getDesiredCountFromSSM: (serviceName) => getDesiredCountFromSSM(ssmClient, serviceName),
  };
}

/**
 * Lists non-prod ECS services in the given cluster.
 * Non-prod services contain "dev" or "staging" in their name.
 *
 * @param {ECSClient} ecsClient - The ECS client
 * @param {string} clusterArn - The ECS cluster ARN
 * @returns {Promise<Array<{serviceName: string, desiredCount: number}>>} Non-prod services
 */
export async function listNonProdServices(ecsClient, clusterArn) {
  const listResponse = await ecsClient.send(new ListServicesCommand({
    cluster: clusterArn,
  }));

  const serviceArns = listResponse.serviceArns || [];

  if (serviceArns.length === 0) {
    return [];
  }

  // Describe services in batches of 10 (AWS API limit)
  const services = [];
  for (let i = 0; i < serviceArns.length; i += 10) {
    const batch = serviceArns.slice(i, i + 10);
    const describeResponse = await ecsClient.send(new DescribeServicesCommand({
      cluster: clusterArn,
      services: batch,
    }));

    for (const service of describeResponse.services || []) {
      if (isNonProdService(service.serviceName)) {
        services.push({
          serviceName: service.serviceName,
          desiredCount: service.desiredCount,
        });
      }
    }
  }

  return services;
}

/**
 * Updates the desired count of an ECS service.
 *
 * @param {ECSClient} ecsClient - The ECS client
 * @param {string} clusterArn - The ECS cluster ARN
 * @param {string} serviceName - The service name
 * @param {number} desiredCount - The new desired count
 * @returns {Promise<void>}
 */
export async function scaleService(ecsClient, clusterArn, serviceName, desiredCount) {
  await ecsClient.send(new UpdateServiceCommand({
    cluster: clusterArn,
    service: serviceName,
    desiredCount,
  }));
}

/**
 * Retrieves the configured desired count for a service from SSM Parameter Store.
 * Parameter path: /finops/ecs/{serviceName}/desired-count
 *
 * @param {SSMClient} ssmClient - The SSM client
 * @param {string} serviceName - The service name
 * @returns {Promise<number>} The configured desired count
 */
export async function getDesiredCountFromSSM(ssmClient, serviceName) {
  const parameterName = `/finops/ecs/${serviceName}/desired-count`;

  const response = await ssmClient.send(new GetParameterCommand({
    Name: parameterName,
  }));

  return parseInt(response.Parameter.Value, 10);
}

/**
 * Determines if a service name indicates a non-production service.
 * Non-prod services contain "dev" or "staging" (case-insensitive).
 *
 * @param {string} serviceName - The service name to check
 * @returns {boolean} true if the service is non-prod
 */
export function isNonProdService(serviceName) {
  const lower = serviceName.toLowerCase();
  return lower.includes('dev') || lower.includes('staging');
}
