import type Database from 'better-sqlite3';
import cors from 'cors';
import express, { Express, Request, Response } from 'express';

export interface AppOptions {
  db?: Database.Database;
  jwtSecret?: string;
  jwtExpiresIn?: string;
}

/**
 * Creates and configures the Express application without binding to a port,
 * making it straightforward to test with Supertest.
 */
export function createApp(_options: AppOptions = {}): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
