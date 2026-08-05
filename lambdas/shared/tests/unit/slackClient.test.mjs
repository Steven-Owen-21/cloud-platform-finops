import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendSlackNotification } from '../../src/slackClient.mjs';

describe('slackClient', () => {
  const mockWebhookUrl = 'https://hooks.slack.com/services/T00/B00/xxxxx';
  const mockNotification = {
    text: 'Test notification',
    blocks: [{ type: 'section', text: { type: 'mrkdwn', text: 'Hello' } }],
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns success when webhook responds with 200', async () => {
    fetch.mockResolvedValue({ ok: true, status: 200 });

    const result = await sendSlackNotification(mockWebhookUrl, mockNotification);

    expect(result).toEqual({ success: true, statusCode: 200 });
    expect(fetch).toHaveBeenCalledWith(mockWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: mockNotification.text, blocks: mockNotification.blocks }),
      signal: expect.any(AbortSignal),
    });
  });

  it('returns failure when webhook responds with non-200', async () => {
    fetch.mockResolvedValue({ ok: false, status: 403 });

    const result = await sendSlackNotification(mockWebhookUrl, mockNotification);

    expect(result).toEqual({ success: false, statusCode: 403 });
  });

  it('handles network errors gracefully', async () => {
    fetch.mockRejectedValue(new Error('Network failure'));

    const result = await sendSlackNotification(mockWebhookUrl, mockNotification);

    expect(result).toEqual({ success: false, statusCode: 0 });
  });

  it('handles timeout (AbortError) gracefully', async () => {
    const abortError = new Error('The operation was aborted');
    abortError.name = 'AbortError';
    fetch.mockRejectedValue(abortError);

    const result = await sendSlackNotification(mockWebhookUrl, mockNotification);

    expect(result).toEqual({ success: false, statusCode: 0 });
  });
});
