import { Router } from 'express';
import { WidgetController } from './widget.controller.js';

const router = Router();
const widgetController = new WidgetController();

// Public endpoints (no auth required — accessed by embedded widget)
router.get('/:botId/config', (req, res, next) =>
  widgetController.getConfig(req, res, next)
);

router.get('/:botId/script', (req, res, next) =>
  widgetController.getEmbedScript(req, res, next)
);

export { router as widgetRoutes };
