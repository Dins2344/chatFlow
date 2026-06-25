import { Request, Response, NextFunction } from 'express';
import { Bot } from '../bots/bot.model.js';
import { AppError } from '../../middleware/error-handler.js';

export class WidgetController {
  /**
   * Public: Get widget configuration for embedding.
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

      res.json({
        status: 'success',
        data: {
          botId: bot._id,
          name: bot.name,
          widgetConfig: bot.widgetConfig,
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
