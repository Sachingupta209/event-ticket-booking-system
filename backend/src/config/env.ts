import dotenv from 'dotenv';
import type jwt from 'jsonwebtoken';

dotenv.config();

export interface AppConfig {
  port: number;
  dbPath: string;
  jwtSecret: string;
  jwtExpiresIn: jwt.SignOptions['expiresIn'];
}

function parsePort(rawPort: string | undefined): number {
  const trimmed = rawPort?.trim();
  if (!trimmed) {
    return 4000;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new Error('PORT must be a valid integer between 1 and 65535');
  }
  const port = Number(trimmed);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid integer between 1 and 65535');
  }
  return port;
}

/**
 * Loads and validates runtime environment configuration.
 */
export function loadConfig(): AppConfig {
  const jwtSecret = process.env.JWT_SECRET?.trim();
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  const port = parsePort(process.env.PORT);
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
