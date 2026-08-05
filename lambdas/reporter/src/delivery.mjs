/**
 * Delivery module — publishes reports via SNS (email) and Slack webhook.
 * Each delivery channel operates independently; one failing does not block the other.
 */

import { PublishCommand } from '@aws-sdk/client-sns';

/**
 * Publishes the email-formatted report to an SNS topic.
 *
 * @param {import('@aws-sdk/client-sns').SNSClient} snsClient - SNS client instance
 * @param {string} topicArn - The SNS topic ARN to publish to
 * @param {string} report - The plain text formatted report
 * @returns {Promise<{messageId: string}>} The SNS publish response
 */
export async function publishToSNS(snsClient, topicArn, report) {
  const response = await snsClient.send(new PublishCommand({
    TopicArn: topicArn,
    Subject: 'FinOps Monthly Cost Report',
    Message: report,
  }));

  return { messageId: response.MessageId };
}

/**
 * Sends the Slack-formatted report to a webhook URL.
 * Uses native fetch() available in Node.js 20+.
 *
 * @param {string} webhookUrl - The Slack incoming webhook URL
 * @param {object} slackReport - The Slack Block Kit formatted message payload
 * @returns {Promise<{ok: boolean}>} Result indicating success
 */
export async function sendToSlack(webhookUrl, slackReport) {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(slackReport),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Slack webhook failed (${response.status}): ${body}`);
  }

  return { ok: true };
}
