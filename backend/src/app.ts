import type Database from 'better-sqlite3';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import type jwt from 'jsonwebtoken';
import { errorHandler } from './middleware/errorHandler';
import { AuthController } from './modules/auth/auth.controller';
import { AuthRepository } from './modules/auth/auth.repository';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';

export interface AppOptions {
  db?: Database.Database;
  jwtSecret?: string;
  jwtExpiresIn?: jwt.SignOptions['expiresIn'];
}

/**
 * Creates and configures the Express application without binding to a port,
 * making it straightforward to test with Supertest.
 */
export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  if (options.db) {
    const jwtSecret = (options.jwtSecret ?? process.env.JWT_SECRET)?.trim();
    if (!jwtSecret) {
      throw new Error('JWT_SECRET is required to enable authentication routes');
    }

    const authRepository = new AuthRepository(options.db);
    const authService = new AuthService(
      authRepository,
      jwtSecret,
      options.jwtExpiresIn ?? '1d',
    );
    const authController = new AuthController(authService);
    app.use('/api/auth', createAuthRouter(authController));
  }

  app.use(errorHandler);

  return app;
}
