import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { authenticate } from './auth.middleware.js';
import { validate } from '../../middleware/validate.js';
import { signupSchema, loginSchema } from './auth.schema.js';

const router = Router();
const authController = new AuthController();

router.post('/signup', validate(signupSchema), (req, res, next) =>
  authController.signup(req, res, next)
);

router.post('/login', validate(loginSchema), (req, res, next) =>
  authController.login(req, res, next)
);

router.get('/me', authenticate, (req, res, next) =>
  authController.me(req, res, next)
);

export { router as authRoutes };
