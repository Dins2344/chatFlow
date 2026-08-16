import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { authenticate } from './auth.middleware.js';
import { validate } from '../../middleware/validate.js';
import { rateLimit } from '../../middleware/rate-limit.js';
import {
  signupSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './auth.schema.js';

const router = Router();
const authController = new AuthController();

/**
 * Rate limits on the credential endpoints.
 *
 * Login is the obvious one (password guessing), but forgot-password matters
 * just as much: without a cap it is a free email-sending machine pointed at
 * any address an attacker chooses, which burns our sending reputation and
 * spams real people.
 */
const authLimiter = rateLimit({
  keyPrefix: 'auth',
  windowSeconds: 15 * 60,
  max: 10,
});

const resetLimiter = rateLimit({
  keyPrefix: 'auth-reset',
  windowSeconds: 60 * 60,
  max: 5,
});

router.post('/signup', authLimiter, validate(signupSchema), (req, res, next) =>
  authController.signup(req, res, next)
);

router.post('/login', authLimiter, validate(loginSchema), (req, res, next) =>
  authController.login(req, res, next)
);

router.post(
  '/forgot-password',
  resetLimiter,
  validate(forgotPasswordSchema),
  (req, res, next) => authController.forgotPassword(req, res, next)
);

router.post(
  '/reset-password',
  resetLimiter,
  validate(resetPasswordSchema),
  (req, res, next) => authController.resetPassword(req, res, next)
);

router.get('/me', authenticate, (req, res, next) =>
  authController.me(req, res, next)
);

export { router as authRoutes };
