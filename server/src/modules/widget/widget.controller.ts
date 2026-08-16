import { Request, Response, NextFunction } from 'express';
import { Bot } from '../bots/bot.model.js';
import { User } from '../../models/user.model.js';
import { getPlan } from '../../config/plans.js';
import { AppError } from '../../middleware/error-handler.js';

export class WidgetController {
  /**
   * Public: Get widget configuration for embedding.
   *
   * Branding is resolved against the owner's CURRENT plan on every read rather
   * than trusted from the stored record. That makes downgrades self-correcting:
   * a Pro user who removed the badge and later cancels gets it back
   * automatically, with no migration or cleanup job. It also means a stale or
   * tampered stored value can never buy a paid perk.
   */
  async getConfig(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const bot = await Bot.findById(req.params.botId);
      if (!bot) {
        throw new AppError('Bot not found', 404);
      }

      const owner = await User.findById(bot.userId).select('plan');
      const plan = getPlan(owner?.plan);

      // toObject(): widgetConfig is a Mongoose subdocument, and spreading it
      // directly would leak internal fields ($__, $isNew, ...) to the widget.
      const stored = bot.toObject().widgetConfig;

      res.json({
        status: 'success',
        data: {
          botId: bot._id,
          name: bot.name,
          widgetConfig: {
            ...stored,
            showBranding: plan.canRemoveBranding
              ? stored.showBranding !== false
              : true,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Public: Generate embed script tag.
   */
  async getEmbedScript(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const bot = await Bot.findById(req.params.botId);
      if (!bot) {
        throw new AppError('Bot not found', 404);
      }

      const apiUrl = `${req.protocol}://${req.get('host')}`;
      const script = `<!-- ChatFlow AI Widget -->
<script
  src="${apiUrl}/widget/chatflow-widget.iife.js"
  data-bot-id="${bot._id}"
  data-api-url="${apiUrl}"
  defer>
</script>`;

      res.json({
        status: 'success',
        data: {
          script,
          botId: bot._id,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}
