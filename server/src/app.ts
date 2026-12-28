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
import {
  billingRoutes,
  billingWebhookHandler,
} from './modules/billing/billing.routes.js';
import { statsRoutes } from './modules/stats/stats.routes.js';

import fs from 'fs';
import path from 'path';

const app = express();

// Serve widget script static files
const widgetDistPath = path.resolve(__dirname, '../../packages/widget/dist');
app.use('/widget', express.static(widgetDistPath));

// ─── Global Middleware ──────────────────────────────
app.use(helmet());

// Behind a PaaS load balancer (Railway/Render/Fly), req.ip is the proxy's
// address unless Express is told to trust the X-Forwarded-For header. The
// per-IP rate limiter is useless without this — every visitor would share
// one bucket.
app.set('trust proxy', 1);

/**
 * CORS is split by audience, because the two halves of this API have opposite
 * requirements:
 *
 *  - Dashboard/auth routes are first-party and cookie/credential bearing, so
 *    they keep a strict two-origin allowlist.
 *  - Widget routes are embedded on arbitrary customer websites. A fixed
 *    allowlist would reject every real install. They accept any origin with
 *    credentials disabled; per-bot `allowedDomains` does the actual gating
 *    (see middleware/verify-bot-origin.ts).
 */
const strictCors = cors({
  origin: [env.DASHBOARD_URL, env.WIDGET_URL],
  credentials: true,
});

const publicWidgetCors = cors({
  origin: true,
  credentials: false,
});

app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

/**
 * The Stripe webhook is mounted HERE, ahead of express.json(), and nowhere
 * else. Signature verification hashes the exact bytes Stripe sent; the JSON
 * parser reserializes the body, which changes those bytes and makes every
 * signature fail. This route therefore needs the raw Buffer.
 *
 * Moving this line below express.json() silently breaks all billing.
 */
app.post(
  '/api/billing/webhook',
  express.raw({ type: 'application/json' }),
  (req, res, next) => billingWebhookHandler(req, res, next)
);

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
// First-party surfaces: strict origin allowlist.
app.use('/api/auth', strictCors, authRoutes);
app.use('/api/bots', strictCors, botRoutes);
app.use('/api/bots', strictCors, documentRoutes);
// Checkout/portal/status. The webhook is mounted above, before the JSON parser.
app.use('/api/billing', strictCors, billingRoutes);
app.use('/api/stats', strictCors, statsRoutes);

// Widget surfaces: reachable from any customer domain.
app.use('/api/chat', publicWidgetCors, chatRoutes);
app.use('/api/widget', publicWidgetCors, widgetRoutes);

// ─── Dashboard SPA ──────────────────────────────────
// Lets one service host everything (see render.yaml). Inert where the build is
// absent: the Docker image omits it, and nginx or Vite serves it instead.
const dashboardDistPath = path.resolve(__dirname, '../../apps/dashboard/dist');
if (fs.existsSync(path.join(dashboardDistPath, 'index.html'))) {
  app.use(express.static(dashboardDistPath));
  // React Router owns the remaining paths. API and asset misses must stay 404s:
  // answering them with HTML turns a clear error into a confusing parse failure.
  app.get(/^\/(?!api\/|widget\/|assets\/)/, (_req, res) => {
    res.sendFile(path.join(dashboardDistPath, 'index.html'));
  });
}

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
