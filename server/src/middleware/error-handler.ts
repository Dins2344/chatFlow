import { Request, Response, NextFunction } from 'express';
import { captureError } from '../config/sentry.js';

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message =
    err instanceof AppError
      ? err.message
      : process.env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err.message;

  // Only report what we did not anticipate. AppError covers deliberate
  // rejections — 404s, quota limits, bad input — and alerting on those would
  // bury the genuine bugs under thousands of routine 400s.
  if (statusCode >= 500) {
    captureError(err, { path: req.path, method: req.method });
  }

  console.error(`[ERROR] ${statusCode} - ${err.message}`);
  if (process.env.NODE_ENV !== 'production') {
    console.error(err.stack);
  }

  res.status(statusCode).json({
    status: 'error',
    message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
}
