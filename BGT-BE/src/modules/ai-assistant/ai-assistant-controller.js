import { sendSuccess } from '../../utils/api-response.js';
import {
  getUserConversation,
  listUserConversations,
  regenerateConversationReply,
  removeUserConversation,
  sendConversationMessage,
  startConversation,
} from './ai-assistant-service.js';

async function sendEventStream(response, operation) {
  const abortController = new AbortController();
  const abortWhenClosed = () => {
    if (!response.writableEnded) abortController.abort();
  };
  const sendEvent = (event, data) => {
    if (!response.writableEnded && !abortController.signal.aborted) {
      response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };
  response.once('close', abortWhenClosed);
  response.status(200);
  response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  response.setHeader('Cache-Control', 'no-cache, no-transform');
  response.setHeader('Connection', 'keep-alive');
  response.setHeader('X-Accel-Buffering', 'no');
  response.flushHeaders?.();

  try {
    const result = await operation({
      signal: abortController.signal,
      onToken: (token) => sendEvent('token', token),
    });
    sendEvent('done', result);
  } catch (error) {
    if (!abortController.signal.aborted) {
      sendEvent('error', {
        message: error.statusCode ? error.message : 'Sweety AI could not finish this response. Please retry.',
      });
    }
  } finally {
    response.removeListener('close', abortWhenClosed);
    if (!response.writableEnded) response.end();
  }
}

export async function listConversations(request, response) {
  return sendSuccess(response, { conversations: await listUserConversations(request.user) });
}

export async function createConversation(request, response) {
  const conversation = await startConversation(request.user, request.validated.body.patientId);
  return sendSuccess(response, { conversation }, 'Conversation created.', 201);
}

export async function getConversation(request, response) {
  const conversation = await getUserConversation(request.user, request.validated.params.conversationId);
  return sendSuccess(response, { conversation });
}

export async function deleteConversation(request, response) {
  const result = await removeUserConversation(request.user, request.validated.params.conversationId);
  return sendSuccess(response, result, 'Conversation deleted.');
}

export async function sendMessage(request, response) {
  const result = await sendConversationMessage(
    request.user,
    request.validated.params.conversationId,
    request.validated.body,
  );
  return sendSuccess(response, result, 'Assistant response ready.');
}

export async function streamMessage(request, response) {
  return sendEventStream(response, ({ onToken, signal }) => sendConversationMessage(
    request.user,
    request.validated.params.conversationId,
    { ...request.validated.body, onToken, signal },
  ));
}

export async function regenerateMessage(request, response) {
  const result = await regenerateConversationReply(
    request.user,
    request.validated.params.conversationId,
    request.validated.params.messageId,
    request.validated.body.externalProcessingConsent,
  );
  return sendSuccess(response, result, 'Assistant response regenerated.');
}

export async function streamRegenerateMessage(request, response) {
  return sendEventStream(response, ({ onToken, signal }) => regenerateConversationReply(
    request.user,
    request.validated.params.conversationId,
    request.validated.params.messageId,
    request.validated.body.externalProcessingConsent,
    { onToken, signal },
  ));
}
