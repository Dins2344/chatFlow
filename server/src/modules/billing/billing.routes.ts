import { Router } from 'express';
import { BillingController } from './billing.controller.js';
import { authenticate } from '../auth/auth.middleware.js';
import { validate } from '../../middleware/validate.js';
import { createCheckoutSchema } from './billing.schema.js';

const router = Router();
const billingController = new BillingController();

// Public: powers the pricing table on the marketing page. No auth — a
// prospect has no account yet, and that is precisely who needs to see this.
router.get('/plans', (req, res, next) =>
  billingController.listPlans(req, res, next)
);

router.post(
  '/checkout',
  authenticate,
  validate(createCheckoutSchema),
  (req, res, next) => billingController.createCheckout(req, res, next)
);

router.post('/portal', authenticate, (req, res, next) =>
  billingController.createPortal(req, res, next)
);

router.get('/status', authenticate, (req, res, next) =>
  billingController.getStatus(req, res, next)
);

export { router as billingRoutes };

/**
 * The webhook is exported separately, NOT mounted on this router.
 *
 * It needs express.raw() applied before the global JSON parser, so app.ts
 * mounts it ahead of everything else. Putting it on this router would place it
 * after express.json() and break signature verification on every event.
 */
export const billingWebhookHandler = (
  ...args: Parameters<BillingController['handleWebhook']>
) => billingController.handleWebhook(...args);
