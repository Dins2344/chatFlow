import { z } from 'zod';

export const uploadDocumentSchema = z.object({
  params: z.object({
    botId: z.string(),
  }),
});

export const deleteDocumentSchema = z.object({
  params: z.object({
    botId: z.string(),
    documentId: z.string(),
  }),
});
