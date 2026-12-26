import { z } from 'zod';

export const conversationIdParams = z.object({
  conversationId: z.string().uuid('Conversation id must be a UUID.'),
}).strict();

export const messageIdParams = z.object({
  conversationId: z.string().uuid('Conversation id must be a UUID.'),
  messageId: z.string().uuid('Message id must be a UUID.'),
}).strict();

export const createConversationBody = z.object({
  patientId: z.string().uuid('Patient id must be a UUID.').optional(),
}).strict();

export const sendMessageBody = z.object({
  message: z.string().trim().min(1, 'Enter a message.').max(2000, 'Messages must be 2,000 characters or fewer.'),
  clientRequestId: z.string().uuid('Request id must be a UUID.'),
  externalProcessingConsent: z.boolean().default(false),
}).strict();

export const regenerateMessageBody = z.object({
  externalProcessingConsent: z.boolean().default(false),
}).strict();
