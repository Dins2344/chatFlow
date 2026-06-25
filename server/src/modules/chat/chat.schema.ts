import { z } from 'zod';

export const sendMessageSchema = z.object({
  body: z.object({
    message: z.string().min(1, 'Message is required').max(4000),
    sessionId: z.string().optional(),
  }),
  params: z.object({
    botId: z.string(),
  }),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>['body'];
