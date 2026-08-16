import { z } from 'zod';

const modelSchema = z.enum(['anthropic', 'openai', 'gemini']);

const widgetConfigSchema = z.object({
  // Hex colour only — this value is interpolated straight into the widget's
  // injected CSS, so an unvalidated string would be a stylesheet injection
  // vector on the customer's own page.
  primaryColor: z
    .string()
    .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Use a hex colour such as #6366f1')
    .optional(),
  title: z.string().max(100).optional(),
  welcomeMessage: z.string().max(500).optional(),
  position: z.enum(['bottom-right', 'bottom-left']).optional(),
  showBranding: z.boolean().optional(),
});

/**
 * Bare hostnames only — no scheme, no path, no port.
 * The origin check compares against the parsed hostname of the request's
 * Origin/Referer header, so 'https://acme.com/' would never match.
 */
const allowedDomainsSchema = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(253)
      .regex(
        /^[a-z0-9.-]+$/,
        'Enter a bare hostname such as example.com (no https://, no path)'
      )
  )
  .max(50);

export const createBotSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Bot name is required').max(100),
    description: z.string().max(500).optional(),
    model: modelSchema.optional(),
    systemPrompt: z.string().max(2000).optional(),
    widgetConfig: widgetConfigSchema.optional(),
    allowedDomains: allowedDomainsSchema.optional(),
  }),
});

export const updateBotSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional(),
    model: modelSchema.optional(),
    systemPrompt: z.string().max(2000).optional(),
    widgetConfig: widgetConfigSchema.optional(),
    allowedDomains: allowedDomainsSchema.optional(),
  }),
  params: z.object({
    id: z.string(),
  }),
});

export type CreateBotInput = z.infer<typeof createBotSchema>['body'];
export type UpdateBotInput = z.infer<typeof updateBotSchema>['body'];
