import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env';

describe('Environment Configuration (loadConfig)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.PORT;
    delete process.env.DB_PATH;
    delete process.env.JWT_SECRET;
    delete process.env.JWT_EXPIRES_IN;
    delete process.env.CORS_ORIGIN;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('throws when JWT_SECRET is missing or blank', () => {
    expect(() => loadConfig()).toThrow(/JWT_SECRET/i);

    process.env.JWT_SECRET = '   ';
    expect(() => loadConfig()).toThrow(/JWT_SECRET/i);
  });

  it('throws when PORT is invalid', () => {
    process.env.JWT_SECRET = 'valid-secret';

    process.env.PORT = 'not-a-number';
    expect(() => loadConfig()).toThrow(/PORT/i);

    process.env.PORT = '0';
    expect(() => loadConfig()).toThrow(/PORT/i);

    process.env.PORT = '70000';
    expect(() => loadConfig()).toThrow(/PORT/i);
  });

  it('uses sensible defaults when optional environment variables are omitted', () => {
    process.env.JWT_SECRET = 'test-secret';

    expect(loadConfig()).toEqual({
      port: 4000,
      dbPath: './data/app.db',
      jwtSecret: 'test-secret',
      jwtExpiresIn: '1d',
      corsOrigins: [],
    });
  });

  it('returns trimmed custom values from environment variables', () => {
    process.env.PORT = '5050';
    process.env.DB_PATH = ' ./custom/events.db ';
    process.env.JWT_SECRET = ' super-secret-key ';
    process.env.JWT_EXPIRES_IN = ' 12h ';
    process.env.CORS_ORIGIN = ' https://app.example.com , http://localhost:5173 ';

    expect(loadConfig()).toEqual({
      port: 5050,
      dbPath: './custom/events.db',
      jwtSecret: 'super-secret-key',
      jwtExpiresIn: '12h',
      corsOrigins: ['https://app.example.com', 'http://localhost:5173'],
    });
  });

  it('ignores empty entries and whitespace in CORS_ORIGIN', () => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.CORS_ORIGIN = '  , https://eventhub.example.com ,  ';

    expect(loadConfig().corsOrigins).toEqual(['https://eventhub.example.com']);
  });
});
