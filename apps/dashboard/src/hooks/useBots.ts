import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Bot, ApiResponse } from '../types';

export interface ChatProviderOption {
  id: 'anthropic' | 'openai' | 'gemini';
  label: string;
  model: string;
  configured: boolean;
  comingSoon: boolean;
}

/**
 * Which answering models exist, and which can be chosen now.
 *
 * The server rejects a bot set to an unavailable provider, so this
 * exists to show that in the picker rather than letting someone choose an
 * option that will be refused on save.
 */
export function useChatProviders() {
  return useQuery({
    queryKey: ['bots', 'providers'],
    queryFn: async () => {
      const { data } = await api.get<
        ApiResponse<{ providers: ChatProviderOption[] }>
      >('/bots/providers');
      return data.data.providers;
    },
    staleTime: 5 * 60_000,
  });
}

export function useBots() {
  return useQuery({
    queryKey: ['bots'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ bots: Bot[] }>>('/bots');
      return data.data.bots;
    },
  });
}

export function useBot(botId: string) {
  return useQuery({
    queryKey: ['bots', botId],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ bot: Bot }>>(`/bots/${botId}`);
      return data.data.bot;
    },
    enabled: !!botId,
  });
}

export function useCreateBot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { name: string; description?: string; model?: string }) => {
      const { data } = await api.post<ApiResponse<{ bot: Bot }>>('/bots', input);
      return data.data.bot;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bots'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

export function useUpdateBot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ botId, ...input }: { botId: string; [key: string]: unknown }) => {
      const { data } = await api.patch<ApiResponse<{ bot: Bot }>>(`/bots/${botId}`, input);
      return data.data.bot;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['bots'] });
      queryClient.invalidateQueries({ queryKey: ['bots', variables.botId] });
    },
  });
}

export function useDeleteBot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (botId: string) => {
      await api.delete(`/bots/${botId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bots'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
