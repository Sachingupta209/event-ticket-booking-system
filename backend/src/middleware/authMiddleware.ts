import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/AppError';
import { AuthTokenPayload } from '../modules/auth/auth.types';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

function isValidTokenPayload(payload: unknown): payload is AuthTokenPayload {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }

  const candidate = payload as Partial<AuthTokenPayload>;
  return (
    Number.isInteger(candidate.userId) &&
    (candidate.userId as number) > 0 &&
    typeof candidate.email === 'string' &&
    (candidate.role === 'user' || candidate.role === 'admin')
  );
}

/**
 * Verifies the Bearer JWT from the Authorization header and attaches the
 * decoded user payload to req.user.
 */
export function requireAuth(jwtSecret: string) {
  const normalizedSecret = jwtSecret.trim();
  if (!normalizedSecret) {
    throw new Error('JWT secret is required');
  }

  return (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError('Authentication required', 401));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError('Authentication required', 401));
      return;
    }

    try {
      const decoded = jwt.verify(token, normalizedSecret);
      if (!isValidTokenPayload(decoded)) {
        next(new AppError('Invalid token payload', 401));
        return;
      }

      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      };
      next();
    } catch {
      next(new AppError('Invalid or expired token', 401));
    }
  };
}

/**
 * Ensures the authenticated user has the 'admin' role.
 */
export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    next(new AppError('Authentication required', 401));
    return;
  }

  if (req.user.role !== 'admin') {
    next(new AppError('Admin access required', 403));
    return;
  }

  next();
}
