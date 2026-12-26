const providerTimeoutMs = 12_000;

export function isConfiguredProviderAvailable(config) {
  return Boolean(
    config.AI_ENABLED
    && config.AI_API_KEY
    && config.AI_MODEL
    && config.AI_PROVIDER === 'openai',
  );
}

function getStreamText(data) {
  const parts = [];
  for (const line of data.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const payloadText = line.slice(5).trim();
    if (!payloadText || payloadText === '[DONE]') continue;
    try {
      const payload = JSON.parse(payloadText);
      const text = payload.choices?.[0]?.delta?.content;
      if (typeof text === 'string' && text) parts.push(text);
    } catch {
      // Ignore malformed provider frames; a missing final response is handled below.
    }
  }
  return parts;
}

export async function requestProviderCompletion({ config, messages, fetchImpl = fetch, onToken, signal }) {
  if (!isConfiguredProviderAvailable(config)) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), providerTimeoutMs);
  const abortFromCaller = () => controller.abort(signal?.reason);
  if (signal?.aborted) abortFromCaller();
  else signal?.addEventListener('abort', abortFromCaller, { once: true });
  try {
    const response = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: config.AI_MODEL,
        messages,
        temperature: 0.35,
        max_tokens: 500,
        stream: Boolean(onToken),
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`AI provider returned ${response.status}.`);
    if (onToken && response.body?.getReader) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let completion = '';
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          const tokens = getStreamText(frame);
          for (const token of tokens) {
            completion += token;
            onToken({ type: 'token', text: token });
          }
        }
        if (done) break;
      }
      if (!completion.trim()) throw new Error('AI provider returned no content.');
      return completion.trim().slice(0, 4000);
    }
    const payload = await response.json();
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('AI provider returned no content.');
    const boundedContent = content.trim().slice(0, 4000);
    if (onToken) onToken({ type: 'token', text: boundedContent });
    return boundedContent;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortFromCaller);
  }
}
