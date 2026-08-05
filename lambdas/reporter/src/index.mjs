/**
 * Cost Report Generator Lambda — triggered by EventBridge monthly schedule.
 *
 * Logic:
 * 1. Determine previous month's date range
 * 2. Try Cost Explorer first, fall back to DynamoDB data
 * 3. Format reports for both channels (email and Slack)
 * 4. Deliver via SNS and Slack independently (log errors, don't throw)
 * 5. Return summary: { period, total, deliveredTo: ['sns', 'slack'] }
 */

import { CostExplorerClient } from '@aws-sdk/client-cost-explorer';
import { SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

import { getCostsByPeriod, aggregateFromDynamoDB } from './costAggregator.mjs';
import { formatEmailReport, formatSlackReport } from './reportFormatter.mjs';
import { publishToSNS, sendToSlack } from './delivery.mjs';

/**
 * Calculates the previous month's start and end dates.
 *
 * @param {Date} [now] - Reference date (defaults to current date)
 * @returns {{startDate: string, endDate: string, period: string}}
 */
export function getPreviousMonthRange(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-indexed, so this is already "previous month" relative to current

  // Previous month
  let prevYear = year;
  let prevMonth = month - 1;
  if (prevMonth < 0) {
    prevMonth = 11;
    prevYear = year - 1;
  }

  // Start of previous month
  const startDate = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-01`;

  // Start of current month (exclusive end for Cost Explorer)
  const endDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;

  // Period label
  const period = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}`;

  return { startDate, endDate, period };
}

/**
 * Lambda handler for the Cost Report Generator.
 *
 * @param {object} event - EventBridge scheduled event
 * @param {object} [context] - Lambda context (unused)
 * @param {object} [deps] - Injectable dependencies for testing
 * @param {import('@aws-sdk/client-cost-explorer').CostExplorerClient} [deps.ceClient]
 * @param {import('@aws-sdk/client-sns').SNSClient} [deps.snsClient]
 * @param {import('@aws-sdk/lib-dynamodb').DynamoDBDocumentClient} [deps.docClient]
 * @returns {Promise<{period: string, total: number, deliveredTo: string[]}>}
 */
export async function handler(event, context, deps = {}) {
  const ceClient = deps.ceClient || new CostExplorerClient({});
  const snsClient = deps.snsClient || new SNSClient({});
  const docClient = deps.docClient || DynamoDBDocumentClient.from(new DynamoDBClient({}));

  const snsTopicArn = process.env.SNS_TOPIC_ARN;
  const slackWebhookUrl = process.env.SLACK_WEBHOOK_URL;

  // 1. Determine previous month's date range
  const { startDate, endDate, period } = getPreviousMonthRange();

  // 2. Get cost data — try Cost Explorer first, fall back to DynamoDB
  let costData;
  try {
    costData = await getCostsByPeriod(ceClient, startDate, endDate);
    console.log(JSON.stringify({ level: 'info', message: 'Cost data retrieved from Cost Explorer', period }));
  } catch (ceError) {
    console.log(JSON.stringify({
      level: 'warn',
      message: 'Cost Explorer unavailable, falling back to DynamoDB',
      error: ceError.message,
    }));

    try {
      costData = await aggregateFromDynamoDB(docClient, period);
      console.log(JSON.stringify({ level: 'info', message: 'Cost data retrieved from DynamoDB', period }));
    } catch (dbError) {
      console.log(JSON.stringify({
        level: 'error',
        message: 'Failed to retrieve cost data from both sources',
        ceError: ceError.message,
        dbError: dbError.message,
      }));
      throw new Error(`Unable to retrieve cost data for period ${period}`);
    }
  }

  // 3. Format reports for both channels
  const emailReport = formatEmailReport(costData);
  const slackReport = formatSlackReport(costData);

  // 4. Deliver via SNS and Slack independently
  const deliveredTo = [];

  // SNS delivery
  if (snsTopicArn) {
    try {
      await publishToSNS(snsClient, snsTopicArn, emailReport);
      deliveredTo.push('sns');
      console.log(JSON.stringify({ level: 'info', message: 'Report published to SNS', topicArn: snsTopicArn }));
    } catch (snsError) {
      console.log(JSON.stringify({
        level: 'error',
        message: 'Failed to publish report to SNS',
        error: snsError.message,
      }));
    }
  } else {
    console.log(JSON.stringify({ level: 'warn', message: 'SNS_TOPIC_ARN not configured, skipping SNS delivery' }));
  }

  // Slack delivery
  if (slackWebhookUrl) {
    try {
      await sendToSlack(slackWebhookUrl, slackReport);
      deliveredTo.push('slack');
      console.log(JSON.stringify({ level: 'info', message: 'Report sent to Slack' }));
    } catch (slackError) {
      console.log(JSON.stringify({
        level: 'error',
        message: 'Failed to send report to Slack',
        error: slackError.message,
      }));
    }
  } else {
    console.log(JSON.stringify({ level: 'warn', message: 'SLACK_WEBHOOK_URL not configured, skipping Slack delivery' }));
  }

  // 5. Return summary
  const summary = {
    period,
    total: costData.total,
    deliveredTo,
  };

  console.log(JSON.stringify({ level: 'info', message: 'Cost report generation complete', ...summary }));

  return summary;
}
