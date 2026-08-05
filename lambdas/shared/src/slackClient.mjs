/**
 * Slack webhook client using native fetch (Node 20+).
 * Posts formatted notification messages to a Slack webhook URL.
 */

const TIMEOUT_MS = 5000;

/**
 * Send a notification to a Slack webhook.
 * @param {string} webhookUrl - Slack incoming webhook URL
 * @param {{ text: string, blocks: object[] }} notification - Formatted notification
 * @returns {Promise<{ success: boolean, statusCode: number }>}
 */
export async function sendSlackNotification(webhookUrl, notification) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: notification.text,
        blocks: notification.blocks,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    return {
      success: response.ok,
      statusCode: response.status,
    };
  } catch (error) {
    const isTimeout = error.name === 'AbortError';
    console.error(
      `[slackClient] Failed to send notification: ${isTimeout ? 'Request timed out' : error.message}`
    );

    return {
      success: false,
      statusCode: 0,
    };
  }
}
