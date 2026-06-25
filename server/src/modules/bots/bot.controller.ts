import { Response, NextFunction } from 'express';
import { BotService } from './bot.service.js';
import type { AuthRequest } from '../auth/auth.middleware.js';

const botService = new BotService();

export class BotController {
  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const bot = await botService.create(req.userId!, req.body);
      res.status(201).json({ status: 'success', data: { bot } });
    } catch (error) {
      next(error);
    }
  }

  async findAll(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const bots = await botService.findAllByUser(req.userId!);
      res.json({ status: 'success', data: { bots } });
    } catch (error) {
      next(error);
    }
  }

  async findOne(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const bot = await botService.findById(req.params.id as string, req.userId!);
      res.json({ status: 'success', data: { bot } });
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const bot = await botService.update(req.params.id as string, req.userId!, req.body);
      res.json({ status: 'success', data: { bot } });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      await botService.delete(req.params.id as string, req.userId!);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
