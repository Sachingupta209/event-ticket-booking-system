import { NextFunction, Request, Response } from 'express';
import { AuthTokenPayload } from '../modules/auth/auth.types';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

/**
 * Verifies the Bearer JWT and attaches the decoded user payload to req.user.
 */
export function requireAuth(_jwtSecret: string) {
  return (_req: AuthenticatedRequest, res: Response, _next: NextFunction): void => {
    res.status(501).json({ error: 'Not implemented' });
  };
}

/**
 * Ensures the authenticated user has the 'admin' role.
 */
export function requireAdmin(
  _req: AuthenticatedRequest,
  res: Response,
  _next: NextFunction,
): void {
  res.status(501).json({ error: 'Not implemented' });
}
