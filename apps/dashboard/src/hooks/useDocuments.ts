import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Document, ApiResponse } from '../types';

export function useDocuments(botId: string) {
  return useQuery({
    queryKey: ['documents', botId],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ documents: Document[] }>>(
        `/bots/${botId}/documents`
      );
      return data.data.documents;
    },
    enabled: !!botId,
    refetchInterval: (query) => {
      // Auto-refetch if any document is still processing
      const docs = query.state.data;
      const hasProcessing = docs?.some(
        (d) => d.status === 'pending' || d.status === 'processing'
      );
      return hasProcessing ? 3000 : false;
    },
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ botId, file }: { botId: string; file: File }) => {
      const formData = new FormData();
      formData.append('file', file);

      const { data } = await api.post<ApiResponse<{ document: Document }>>(
        `/bots/${botId}/documents`,
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      );
      return data.data.document;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['documents', variables.botId] });
      // Keep the dashboard's document tile in step with reality.
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

/** Adds a web page as a training source. */
export function useAddUrl() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ botId, url }: { botId: string; url: string }) => {
      const { data } = await api.post<ApiResponse<{ document: Document }>>(
        `/bots/${botId}/documents/url`,
        { url }
      );
      return data.data.document;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['documents', variables.botId] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}

/** Re-runs ingestion for a document stuck at `failed`. */
export function useRetryDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      botId,
      documentId,
    }: {
      botId: string;
      documentId: string;
    }) => {
      await api.post(`/bots/${botId}/documents/${documentId}/retry`);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['documents', variables.botId] });
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ botId, documentId }: { botId: string; documentId: string }) => {
      await api.delete(`/bots/${botId}/documents/${documentId}`);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['documents', variables.botId] });
      // Keep the dashboard's document tile in step with reality.
      queryClient.invalidateQueries({ queryKey: ['stats'] });
    },
  });
}
