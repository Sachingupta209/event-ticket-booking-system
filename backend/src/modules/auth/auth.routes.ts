import { Router } from 'express';
import { AuthController } from './auth.controller';

/**
 * Defines authentication endpoints under /api/auth.
 */
export function createAuthRouter(authController: AuthController): Router {
  const router = Router();

  router.post('/register', authController.register);
  router.post('/login', authController.login);

  return router;
}
