import { Router } from 'express';
import { ChatController } from './chat.controller.js';
import { authenticate } from '../auth/auth.middleware.js';
import { validate } from '../../middleware/validate.js';
import { rateLimit } from '../../middleware/rate-limit.js';
import { verifyBotOrigin } from '../../middleware/verify-bot-origin.js';
import { enforceQuota } from '../../middleware/enforce-quota.js';
import { sendMessageSchema } from './chat.schema.js';

const router = Router();
const chatController = new ChatController();

/**
 * Public: send message to bot (used by widget).
 *
 * This endpoint is unauthenticated by design — anonymous site visitors use it —
 * which makes it the one route that can burn the LLM budget without a login.
 * Three layers guard it, cheapest first: a per-IP rate limit, the bot's own
 * domain allowlist, and the owner's monthly message quota. The quota is the
 * one that actually bounds the monthly bill.
 */
router.post(
  '/:botId/message',
  rateLimit({
    keyPrefix: 'chat',
    windowSeconds: 60,
    max: 20,
    // Limit per visitor per bot, so heavy traffic on one customer's site
    // never throttles a different customer's widget.
    identify: (req) => `${req.params.botId}:${req.ip || 'unknown'}`,
  }),
  verifyBotOrigin,
  enforceQuota,
  validate(sendMessageSchema),
  (req, res, next) => chatController.sendMessage(req, res, next)
);

// Admin: list chat sessions for a bot
router.get('/:botId/sessions', authenticate, (req, res, next) =>
  chatController.getSessions(req, res, next)
);

// Admin: get messages for a session
router.get('/sessions/:sessionId/messages', authenticate, (req, res, next) =>
  chatController.getSessionMessages(req, res, next)
);

export { router as chatRoutes };
