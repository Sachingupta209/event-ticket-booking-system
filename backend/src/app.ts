import cors from 'cors';
import express, { Express, Request, Response } from 'express';

/**
 * Creates and configures the Express application without binding to a port,
 * making it straightforward to test with Supertest.
 */
export function createApp(): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
