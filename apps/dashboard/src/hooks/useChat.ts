import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { ChatSession, Message, ChatResponse, ApiResponse } from '../types';

export function useChatSessions(botId: string) {
  return useQuery({
    queryKey: ['chat-sessions', botId],
    queryFn: async () => {
      const { data } = await api.get<
        ApiResponse<{
          sessions: Array<{
            session: ChatSession;
            messageCount: number;
            lastMessage?: Message;
          }>;
        }>
      >(`/chat/${botId}/sessions`);
      return data.data.sessions;
    },
    enabled: !!botId,
  });
}

export function useSessionMessages(sessionId: string) {
  return useQuery({
    queryKey: ['messages', sessionId],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ messages: Message[] }>>(
        `/chat/sessions/${sessionId}/messages`
      );
      return data.data.messages;
    },
    enabled: !!sessionId,
  });
}

export function useSendMessage() {
  return useMutation({
    mutationFn: async ({
      botId,
      message,
      sessionId,
    }: {
      botId: string;
      message: string;
      sessionId?: string;
    }) => {
      const { data } = await api.post<ApiResponse<ChatResponse>>(
        `/chat/${botId}/message`,
        { message, sessionId }
      );
      return data.data;
    },
  });
}
