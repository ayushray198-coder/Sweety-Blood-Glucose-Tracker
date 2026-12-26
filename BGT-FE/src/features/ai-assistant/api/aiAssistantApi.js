import { apiClient } from '../../../services/apiClient.js';

export async function getAssistantConversations() {
  const response = await apiClient.get('/ai/conversations');
  return response.data.data.conversations;
}

export async function createAssistantConversation(input = {}) {
  const response = await apiClient.post('/ai/conversations', input);
  return response.data.data.conversation;
}

export async function getAssistantConversation(conversationId) {
  const response = await apiClient.get(`/ai/conversations/${conversationId}`);
  return response.data.data.conversation;
}

export async function deleteAssistantConversation(conversationId) {
  const response = await apiClient.delete(`/ai/conversations/${conversationId}`);
  return response.data.data;
}

export async function sendAssistantMessage(conversationId, input) {
  const { onToken, signal, ...payload } = input;
  return postAssistantStream(`/ai/conversations/${conversationId}/messages/stream`, payload, { onToken, signal });
}

export async function regenerateAssistantMessage(conversationId, messageId, input) {
  const { onToken, signal, ...payload } = input;
  return postAssistantStream(`/ai/conversations/${conversationId}/messages/${messageId}/regenerate/stream`, payload, { onToken, signal });
}

async function postAssistantStream(path, input, { onToken, signal }) {
  const response = await fetch(apiClient.getUri({ url: path }), {
    method: 'POST',
    credentials: 'include',
    signal,
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
      'X-Sweety-Request': '1',
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new Error(data.message ?? 'Could not get an assistant response.');
    error.response = { data };
    throw error;
  }

  const reader = response.body?.getReader?.();
  const decoder = new TextDecoder();
  let buffer = '';
  let result;
  function handleFrame(frame) {
    const eventName = frame.split(/\r?\n/).find((line) => line.startsWith('event:'))?.slice(6).trim();
    const data = frame.split(/\r?\n/).filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim()).join('\n');
    if (!eventName || !data) return;
    const payload = JSON.parse(data);
    if (eventName === 'token') onToken?.(payload);
    if (eventName === 'done') result = payload;
    if (eventName === 'error') {
      const error = new Error(payload.message ?? 'Sweety AI could not finish this response.');
      error.response = { data: { message: error.message } };
      throw error;
    }
  }

  if (!reader) {
    buffer = await response.text();
    for (const frame of buffer.split(/\r?\n\r?\n/)) handleFrame(frame);
    return result;
  }
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = frames.pop() ?? '';
    for (const frame of frames) handleFrame(frame);
    if (done) break;
  }
  if (!result) throw new Error('The assistant response stream ended unexpectedly. Please retry.');
  return result;
}
