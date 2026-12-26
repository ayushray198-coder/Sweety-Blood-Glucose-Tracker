import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createAssistantConversation,
  deleteAssistantConversation,
  getAssistantConversation,
  getAssistantConversations,
  regenerateAssistantMessage,
  sendAssistantMessage,
} from '../api/aiAssistantApi.js';

export const assistantConversationsKey = (userId) => ['ai-assistant', userId, 'conversations'];
export const assistantConversationKey = (userId, conversationId) => ['ai-assistant', userId, 'conversation', conversationId];

export function useAssistantConversations(userId) {
  return useQuery({
    queryKey: assistantConversationsKey(userId),
    queryFn: getAssistantConversations,
    enabled: Boolean(userId),
  });
}

export function useAssistantConversation(userId, conversationId) {
  return useQuery({
    queryKey: assistantConversationKey(userId, conversationId),
    queryFn: () => getAssistantConversation(conversationId),
    enabled: Boolean(userId && conversationId),
  });
}

export function useCreateAssistantConversation(userId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAssistantConversation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: assistantConversationsKey(userId) }),
  });
}

export function useDeleteAssistantConversation(userId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAssistantConversation,
    onSuccess: (_result, conversationId) => {
      queryClient.removeQueries({ queryKey: assistantConversationKey(userId, conversationId) });
      queryClient.invalidateQueries({ queryKey: assistantConversationsKey(userId) });
    },
  });
}

export function useSendAssistantMessage(userId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, ...input }) => sendAssistantMessage(conversationId, input),
    onSuccess: (_result, input) => {
      queryClient.invalidateQueries({ queryKey: assistantConversationKey(userId, input.conversationId) });
      queryClient.invalidateQueries({ queryKey: assistantConversationsKey(userId) });
    },
  });
}

export function useRegenerateAssistantMessage(userId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ conversationId, messageId, externalProcessingConsent, onToken, signal }) => regenerateAssistantMessage(
      conversationId,
      messageId,
      { externalProcessingConsent, onToken, signal },
    ),
    onSuccess: (_result, input) => queryClient.invalidateQueries({ queryKey: assistantConversationKey(userId, input.conversationId) }),
  });
}
