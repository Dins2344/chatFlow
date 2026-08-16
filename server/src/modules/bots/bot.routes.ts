import { Router } from 'express';
import { BotController } from './bot.controller.js';
import { authenticate } from '../auth/auth.middleware.js';
import { validate } from '../../middleware/validate.js';
import { createBotSchema, updateBotSchema } from './bot.schema.js';
import { listChatProviders } from '../../providers/provider.factory.js';

const router = Router();
const botController = new BotController();

// All bot routes require authentication
router.use(authenticate);

/**
 * Which answering models this server can actually use.
 *
 * Mounted before '/:id' so it is not captured as a bot ID. The dashboard uses
 * it to disable options the server has no key for, instead of letting someone
 * pick a model that will fail.
 */
router.get('/providers', (_req, res) => {
  res.json({ status: 'success', data: { providers: listChatProviders() } });
});

router.post('/', validate(createBotSchema), (req, res, next) =>
  botController.create(req, res, next)
);

router.get('/', (req, res, next) =>
  botController.findAll(req, res, next)
);

router.get('/:id', (req, res, next) =>
  botController.findOne(req, res, next)
);

router.patch('/:id', validate(updateBotSchema), (req, res, next) =>
  botController.update(req, res, next)
);

router.delete('/:id', (req, res, next) =>
  botController.delete(req, res, next)
);

export { router as botRoutes };
