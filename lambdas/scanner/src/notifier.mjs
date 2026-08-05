/**
 * Notifier — formats scan results and publishes to SNS.
 */

import { PublishCommand } from '@aws-sdk/client-sns';

/**
 * Format scan results into a human-readable text message.
 * @param {Array<{resourceId: string, resourceType: string, estimatedMonthlyCost: number, reason: string}>} resources
 * @returns {string}
 */
export function formatScanResults(resources) {
  if (!resources || resources.length === 0) {
    return 'Orphaned Resource Scan: No orphaned resources detected.';
  }

  const lines = [
    '⚠️ Orphaned Resource Scan Results',
    '═══════════════════════════════════',
    '',
    `Found ${resources.length} orphaned resource${resources.length > 1 ? 's' : ''}:`,
    ''
  ];

  const totalCost = resources.reduce((sum, r) => sum + r.estimatedMonthlyCost, 0);

  for (const resource of resources) {
    lines.push(`• [${resource.resourceType}] ${resource.resourceId}`);
    lines.push(`  Reason: ${resource.reason}`);
    lines.push(`  Estimated monthly cost: $${resource.estimatedMonthlyCost.toFixed(2)}`);
    lines.push('');
  }

  lines.push('───────────────────────────────────');
  lines.push(`Total estimated monthly waste: $${totalCost.toFixed(2)}`);
  lines.push('');
  lines.push('Action: Review and delete unused resources to reduce costs.');

  return lines.join('\n');
}

/**
 * Alias for formatScanResults — used by property tests and external consumers.
 * @param {Array<{resourceId: string, resourceType: string, estimatedMonthlyCost: number, reason?: string}>} resources
 * @returns {string}
 */
export const formatScanAlert = formatScanResults;

/**
 * Publish a message to an SNS topic.
 * @param {import('@aws-sdk/client-sns').SNSClient} snsClient
 * @param {string} topicArn
 * @param {string} message
 * @returns {Promise<{MessageId: string}>}
 */
export async function publishToSNS(snsClient, topicArn, message) {
  const command = new PublishCommand({
    TopicArn: topicArn,
    Subject: 'FinOps Alert: Orphaned Resources Detected',
    Message: message
  });

  const response = await snsClient.send(command);
  return { MessageId: response.MessageId };
}
