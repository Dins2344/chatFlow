import { Request, Response, NextFunction } from 'express';
import { ChatService } from './chat.service.js';
import type { AuthRequest } from '../auth/auth.middleware.js';

const chatService = new ChatService();

export class ChatController {
  /**
   * Public endpoint: send a message to a bot (used by widget).
   */
  async sendMessage(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const botId = req.params.botId as string;
      const { message, sessionId } = req.body;

      const result = await chatService.sendMessage(botId, message, sessionId);

      res.json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin endpoint: list sessions for a bot.
   */
  async getSessions(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const sessions = await chatService.getSessions(
        req.params.botId as string,
        req.userId as string
      );
      res.json({
        status: 'success',
        data: { sessions },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Admin endpoint: get messages for a session.
   */
  async getSessionMessages(
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const messages = await chatService.getSessionMessages(
        req.params.sessionId as string,
        req.userId as string
      );
      res.json({
        status: 'success',
        data: { messages },
      });
    } catch (error) {
      next(error);
    }
  }
}
