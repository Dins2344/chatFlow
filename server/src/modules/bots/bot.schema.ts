import { z } from 'zod';

export const createBotSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Bot name is required').max(100),
    description: z.string().max(500).optional(),
    model: z.enum(['openai', 'gemini']).optional(),
    systemPrompt: z.string().max(2000).optional(),
    widgetConfig: z
      .object({
        primaryColor: z.string().optional(),
        title: z.string().max(100).optional(),
        welcomeMessage: z.string().max(500).optional(),
        position: z.enum(['bottom-right', 'bottom-left']).optional(),
      })
      .optional(),
  }),
});

export const updateBotSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    model: z.enum(['openai', 'gemini']).optional(),
    systemPrompt: z.string().max(2000).optional(),
    widgetConfig: z
      .object({
        primaryColor: z.string().optional(),
        title: z.string().max(100).optional(),
        welcomeMessage: z.string().max(500).optional(),
        position: z.enum(['bottom-right', 'bottom-left']).optional(),
      })
      .optional(),
  }),
  params: z.object({
    id: z.string(),
  }),
});

export type CreateBotInput = z.infer<typeof createBotSchema>['body'];
export type UpdateBotInput = z.infer<typeof updateBotSchema>['body'];
