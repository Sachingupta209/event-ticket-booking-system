import type Database from 'better-sqlite3';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';
import type jwt from 'jsonwebtoken';
import { parseCorsOrigins } from './config/env';
import { requireAuth } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { AuthController } from './modules/auth/auth.controller';
import { AuthRepository } from './modules/auth/auth.repository';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { BookingsController } from './modules/bookings/bookings.controller';
import { BookingsRepository } from './modules/bookings/bookings.repository';
import {
  createBookingsRouter,
  createEventBookingsRouter,
} from './modules/bookings/bookings.routes';
import { BookingsService } from './modules/bookings/bookings.service';
import { EventsController } from './modules/events/events.controller';
import { EventsRepository } from './modules/events/events.repository';
import { createEventsRouter } from './modules/events/events.routes';
import { EventsService } from './modules/events/events.service';

export interface AppOptions {
  db?: Database.Database;
  jwtSecret?: string;
  jwtExpiresIn?: jwt.SignOptions['expiresIn'];
  corsOrigins?: string[];
}

/**
 * Creates and configures the Express application without binding to a port,
 * making it straightforward to test with Supertest.
 */
export function createApp(options: AppOptions = {}): Express {
  const app = express();

  const allowedOrigins =
    options.corsOrigins ?? parseCorsOrigins(process.env.CORS_ORIGIN);
  const corsMiddleware =
    allowedOrigins.length > 0 && !allowedOrigins.includes('*')
      ? cors({
          origin: (origin, callback) => {
            callback(null, !origin || allowedOrigins.includes(origin));
          },
        })
      : cors();

  app.use(corsMiddleware);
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

    const authenticate = requireAuth(jwtSecret);
    const eventsRepository = new EventsRepository(options.db);
    const eventsService = new EventsService(eventsRepository);
    const eventsController = new EventsController(eventsService);
    app.use('/api/events', createEventsRouter(eventsController, authenticate));

    const bookingsRepository = new BookingsRepository(options.db);
    const bookingsService = new BookingsService(bookingsRepository);
    const bookingsController = new BookingsController(bookingsService);
    app.use(
      '/api/events',
      createEventBookingsRouter(bookingsController, authenticate),
    );
    app.use(
      '/api/bookings',
      createBookingsRouter(bookingsController, authenticate),
    );
  }

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
}
