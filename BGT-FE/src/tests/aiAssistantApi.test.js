import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendAssistantMessage } from '../features/ai-assistant/api/aiAssistantApi.js';

afterEach(() => vi.unstubAllGlobals());

describe('AI assistant event stream API', () => {
  it('forwards streamed tokens and returns the persisted conversation response', async () => {
    const persisted = {
      userMessage: { id: 'user-1', role: 'USER', content: 'Hello' },
      assistantMessage: { id: 'assistant-1', role: 'ASSISTANT', content: 'Hello there.' },
    };
    const fetchMock = vi.fn(async (_url, options) => {
      expect(options.credentials).toBe('include');
      expect(options.headers['X-Sweety-Request']).toBe('1');
      return new Response([
        'event: token\ndata: {"type":"token","text":"Hello "}\n\n',
        `event: done\ndata: ${JSON.stringify(persisted)}\n\n`,
      ].join(''), { headers: { 'Content-Type': 'text/event-stream' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const streamed = [];
    const result = await sendAssistantMessage('conversation-1', {
      message: 'Hello',
      clientRequestId: '10000000-0000-4000-8000-000000000001',
      externalProcessingConsent: true,
      onToken: (event) => streamed.push(event.text),
    });

    expect(streamed).toEqual(['Hello ']);
    expect(result).toEqual(persisted);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
