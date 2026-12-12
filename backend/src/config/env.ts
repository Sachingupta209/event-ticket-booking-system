import dotenv from 'dotenv';
import type jwt from 'jsonwebtoken';

dotenv.config();

export interface AppConfig {
  port: number;
  dbPath: string;
  jwtSecret: string;
  jwtExpiresIn: jwt.SignOptions['expiresIn'];
}

/**
 * Loads and validates runtime environment configuration.
 */
export function loadConfig(): AppConfig {
  const jwtSecret = process.env.JWT_SECRET?.trim();
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  const port = Number(process.env.PORT) || 4000;
  const dbPath = process.env.DB_PATH?.trim() || './data/app.db';
  const jwtExpiresIn = (process.env.JWT_EXPIRES_IN?.trim() ||
    '1d') as jwt.SignOptions['expiresIn'];

  return {
    port,
    dbPath,
    jwtSecret,
    jwtExpiresIn,
  };
}
