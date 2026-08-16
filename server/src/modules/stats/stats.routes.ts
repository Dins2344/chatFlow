import { Router, Response, NextFunction } from 'express';
import { StatsService } from './stats.service.js';
import { authenticate, type AuthRequest } from '../auth/auth.middleware.js';

const router = Router();
const statsService = new StatsService();

router.get(
  '/',
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const stats = await statsService.getForUser(req.userId as string);
      res.json({ status: 'success', data: stats });
    } catch (error) {
      next(error);
    }
  }
);

export { router as statsRoutes };
