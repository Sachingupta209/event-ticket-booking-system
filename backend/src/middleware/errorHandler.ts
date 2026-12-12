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

  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({ error: 'Invalid JSON request body' });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
}
