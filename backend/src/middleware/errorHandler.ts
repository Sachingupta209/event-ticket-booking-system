import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

/**
 * Centralized Express error handler that translates AppError instances into
 * structured JSON responses and shields unexpected internal errors.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
}
