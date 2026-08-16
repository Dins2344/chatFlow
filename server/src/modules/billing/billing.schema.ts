import { z } from 'zod';

export const createCheckoutSchema = z.object({
  body: z.object({
    // 'free' is deliberately excluded — downgrading happens through the
    // Customer Portal, not by checking out a zero-price plan.
    plan: z.enum(['starter', 'pro']),
  }),
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>['body'];
