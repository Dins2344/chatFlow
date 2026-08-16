import { z } from 'zod';

export const addUrlSchema = z.object({
  body: z.object({
    url: z
      .string()
      .trim()
      .min(1, 'A URL is required')
      .max(2048, 'That URL is too long'),
  }),
  params: z.object({
    botId: z.string(),
  }),
});

export type AddUrlInput = z.infer<typeof addUrlSchema>['body'];
