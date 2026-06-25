import { Router } from 'express';
import { ChatController } from './chat.controller.js';
import { authenticate } from '../auth/auth.middleware.js';
import { validate } from '../../middleware/validate.js';
import { sendMessageSchema } from './chat.schema.js';

const router = Router();
const chatController = new ChatController();

// Public: send message to bot (used by widget)
router.post(
  '/:botId/message',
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
