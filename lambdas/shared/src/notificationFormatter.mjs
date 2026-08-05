/**
 * Notification formatters for FinOps platform events.
 * Produces both plain text (for fallback/email) and Slack Block Kit blocks.
 */

/**
 * Format a deployment notification.
 * @param {object} event
 * @param {string} event.environment - Target environment (e.g. 'production')
 * @param {string} event.commitSha - Git commit SHA deployed
 * @param {'success'|'failure'} event.status - Deployment outcome
 * @param {string} event.timestamp - ISO 8601 timestamp
 * @returns {{ text: string, blocks: object[] }}
 */
export function formatDeploymentNotification(event) {
  const { environment, commitSha, status, timestamp } = event;
  const emoji = status === 'success' ? '✅' : '❌';
  const statusLabel = status === 'success' ? 'Success' : 'Failure';

  const text = `${emoji} Deployment ${statusLabel} — ${environment} (${commitSha}) at ${timestamp}`;

  const blocks = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${emoji} Deployment ${statusLabel}`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Environment:*\n${environment}` },
        { type: 'mrkdwn', text: `*Status:*\n${statusLabel}` },
        { type: 'mrkdwn', text: `*Commit SHA:*\n\`${commitSha}\`` },
        { type: 'mrkdwn', text: `*Timestamp:*\n${timestamp}` },
      ],
    },
  ];

  return { text, blocks };
}

/**
 * Format a pipeline completion notification.
 * @param {object} event
 * @param {'pass'|'fail'} event.status - Pipeline outcome
 * @param {number} event.duration - Duration in seconds
 * @param {string} event.runLink - URL to the pipeline run
 * @param {string} event.workflow - Workflow name
 * @returns {{ text: string, blocks: object[] }}
 */
export function formatPipelineNotification(event) {
  const { status, duration, runLink, workflow } = event;
  const emoji = status === 'pass' ? '✅' : '❌';
  const statusLabel = status === 'pass' ? 'Passed' : 'Failed';
  const durationFormatted = formatDuration(duration);

  const text = `${emoji} Pipeline ${statusLabel} — ${workflow} completed in ${durationFormatted} | ${runLink}`;

  const blocks = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${emoji} Pipeline ${statusLabel}`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Workflow:*\n${workflow}` },
        { type: 'mrkdwn', text: `*Status:*\n${statusLabel}` },
        { type: 'mrkdwn', text: `*Duration:*\n${durationFormatted}` },
        { type: 'mrkdwn', text: `*Run Link:*\n<${runLink}|View Run>` },
      ],
    },
  ];

  return { text, blocks };
}

/**
 * Format an orphaned resource scanner alert.
 * @param {object} event
 * @param {{ resourceId: string, resourceType: string, estimatedMonthlyCost: number }[]} event.resources
 * @param {number} event.totalEstimatedCost - Sum of all resource costs
 * @param {string} event.scanTimestamp - ISO 8601 timestamp of the scan
 * @returns {{ text: string, blocks: object[] }}
 */
export function formatScannerAlert(event) {
  const { resources, totalEstimatedCost, scanTimestamp } = event;

  const resourceLines = resources.map(
    (r) => `• ${r.resourceId} (${r.resourceType}) — £${r.estimatedMonthlyCost.toFixed(2)}/mo`
  );

  const text = [
    `🔍 Orphaned Resources Detected — ${resources.length} resource(s), estimated £${totalEstimatedCost.toFixed(2)}/mo`,
    '',
    ...resourceLines,
    '',
    `Scan time: ${scanTimestamp}`,
  ].join('\n');

  const blocks = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `🔍 Orphaned Resources Detected`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Resources Found:*\n${resources.length}` },
        { type: 'mrkdwn', text: `*Total Estimated Cost:*\n£${totalEstimatedCost.toFixed(2)}/mo` },
        { type: 'mrkdwn', text: `*Scan Time:*\n${scanTimestamp}` },
      ],
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: resourceLines.join('\n'),
      },
    },
  ];

  return { text, blocks };
}

/**
 * Format seconds into a human-readable duration string.
 * @param {number} seconds
 * @returns {string}
 */
function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}
