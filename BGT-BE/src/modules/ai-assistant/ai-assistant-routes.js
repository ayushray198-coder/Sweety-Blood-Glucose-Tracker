import { Router } from 'express';
import { ROLES } from '../../constants/roles.constants.js';
import { authenticate } from '../../middleware/auth.middleware.js';
import { requireRole } from '../../middleware/role.middleware.js';
import { aiMessageRateLimit } from '../../middleware/rate-limit.middleware.js';
import { validateRequest } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  regenerateMessage,
  sendMessage,
  streamMessage,
  streamRegenerateMessage,
} from './ai-assistant-controller.js';
import {
  conversationIdParams,
  createConversationBody,
  messageIdParams,
  regenerateMessageBody,
  sendMessageBody,
} from './ai-assistant-validator.js';

const aiAssistantRouter = Router();
aiAssistantRouter.use(authenticate, requireRole(ROLES.PATIENT, ROLES.DOCTOR));
aiAssistantRouter.get('/conversations', asyncHandler(listConversations));
aiAssistantRouter.post('/conversations', validateRequest({ body: createConversationBody }), asyncHandler(createConversation));
aiAssistantRouter.get('/conversations/:conversationId', validateRequest({ params: conversationIdParams }), asyncHandler(getConversation));
aiAssistantRouter.delete('/conversations/:conversationId', validateRequest({ params: conversationIdParams }), asyncHandler(deleteConversation));
aiAssistantRouter.post(
  '/conversations/:conversationId/messages',
  aiMessageRateLimit,
  validateRequest({ params: conversationIdParams, body: sendMessageBody }),
  asyncHandler(sendMessage),
);
aiAssistantRouter.post(
  '/conversations/:conversationId/messages/stream',
  aiMessageRateLimit,
  validateRequest({ params: conversationIdParams, body: sendMessageBody }),
  asyncHandler(streamMessage),
);
aiAssistantRouter.post(
  '/conversations/:conversationId/messages/:messageId/regenerate',
  aiMessageRateLimit,
  validateRequest({ params: messageIdParams, body: regenerateMessageBody }),
  asyncHandler(regenerateMessage),
);
aiAssistantRouter.post(
  '/conversations/:conversationId/messages/:messageId/regenerate/stream',
  aiMessageRateLimit,
  validateRequest({ params: messageIdParams, body: regenerateMessageBody }),
  asyncHandler(streamRegenerateMessage),
);

export default aiAssistantRouter;
