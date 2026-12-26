import { afterEach, describe, expect, it, vi } from 'vitest';
import { isConfiguredProviderAvailable, requestProviderCompletion } from '../../src/modules/ai-assistant/ai-provider.js';

afterEach(() => vi.restoreAllMocks());

describe('server-side AI provider adapter', () => {
  it('does not make a provider call while disabled or configured for an unsupported provider', async () => {
    const fetchMock = vi.fn();
    expect(isConfiguredProviderAvailable({ AI_ENABLED: false, AI_API_KEY: 'secret', AI_MODEL: 'model', AI_PROVIDER: 'openai' })).toBe(false);
    expect(isConfiguredProviderAvailable({ AI_ENABLED: true, AI_API_KEY: 'secret', AI_MODEL: 'model', AI_PROVIDER: 'other' })).toBe(false);
    expect(await requestProviderCompletion({
      config: { AI_ENABLED: false, AI_API_KEY: 'secret', AI_MODEL: 'model', AI_PROVIDER: 'openai' },
      messages: [],
      fetchImpl: fetchMock,
    })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls only the configured provider using server-side credentials and bounded output', async () => {
    const fetchMock = vi.fn(async (url, options) => {
      expect(url).toBe('https://api.openai.com/v1/chat/completions');
      expect(options.headers.Authorization).toBe('Bearer server-only-key');
      expect(JSON.parse(options.body)).toMatchObject({ model: 'gpt-4o-mini', max_tokens: 500 });
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'A concise educational response.' } }] }) };
    });
    const result = await requestProviderCompletion({
      config: { AI_ENABLED: true, AI_API_KEY: 'server-only-key', AI_MODEL: 'gpt-4o-mini', AI_PROVIDER: 'openai' },
      messages: [{ role: 'user', content: 'What does glucose mean?' }],
      fetchImpl: fetchMock,
    });
    expect(result).toBe('A concise educational response.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('surfaces provider failures so the service can use deterministic fallback', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 503 }));
    await expect(requestProviderCompletion({
      config: { AI_ENABLED: true, AI_API_KEY: 'server-only-key', AI_MODEL: 'gpt-4o-mini', AI_PROVIDER: 'openai' },
      messages: [],
      fetchImpl: fetchMock,
    })).rejects.toThrow('AI provider returned 503');
  });

  it('streams provider deltas while returning the persisted full answer', async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"A concise "}}]}\n\n'));
        controller.enqueue(encoder.encode('data: {"choices":[{"delta":{"content":"answer."}}]}\n\n'));
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      },
    });
    const fetchMock = vi.fn(async (_url, options) => {
      expect(JSON.parse(options.body).stream).toBe(true);
      return { ok: true, body };
    });
    const tokens = [];
    const content = await requestProviderCompletion({
      config: { AI_ENABLED: true, AI_API_KEY: 'server-only-key', AI_MODEL: 'gpt-4o-mini', AI_PROVIDER: 'openai' },
      messages: [{ role: 'user', content: 'Explain glucose.' }],
      onToken: (event) => tokens.push(event),
      fetchImpl: fetchMock,
    });
    expect(content).toBe('A concise answer.');
    expect(tokens.map((item) => item.text).join('')).toBe(content);
  });

  it('forwards cancellation to an in-flight provider request', async () => {
    const abortController = new AbortController();
    const fetchMock = vi.fn(async (_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Stopped', 'AbortError')), { once: true });
    }));
    const pending = requestProviderCompletion({
      config: { AI_ENABLED: true, AI_API_KEY: 'server-only-key', AI_MODEL: 'gpt-4o-mini', AI_PROVIDER: 'openai' },
      messages: [],
      onToken: vi.fn(),
      signal: abortController.signal,
      fetchImpl: fetchMock,
    });
    abortController.abort();
    await expect(pending).rejects.toHaveProperty('name', 'AbortError');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
