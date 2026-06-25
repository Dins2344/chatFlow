import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { botRoutes } from './modules/bots/bot.routes.js';
import { documentRoutes } from './modules/documents/document.routes.js';
import { chatRoutes } from './modules/chat/chat.routes.js';
import { widgetRoutes } from './modules/widget/widget.routes.js';

import path from 'path';

const app = express();

// Serve widget script static files
const widgetDistPath = path.resolve(__dirname, '../../packages/widget/dist');
app.use('/widget', express.static(widgetDistPath));

// ─── Global Middleware ──────────────────────────────
app.use(helmet());
app.use(
  cors({
    origin: [env.DASHBOARD_URL, env.WIDGET_URL],
    credentials: true,
  })
);
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Health Check ───────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// ─── API Routes ─────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/bots', botRoutes);
app.use('/api/bots', documentRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/widget', widgetRoutes);

// ─── 404 Handler ────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found',
  });
});

// ─── Error Handler ──────────────────────────────────
app.use(errorHandler);

export { app };
