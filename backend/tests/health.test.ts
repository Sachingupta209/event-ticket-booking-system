import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

describe('GET /api/health and CORS configuration', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;

  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }
  });

  it('returns 200 and ok status', async () => {
    const app = createApp();

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('returns JSON 404 error for unknown API routes', async () => {
    const app = createApp();

    const response = await request(app).get('/api/unknown-route');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ error: 'Route not found' });
  });

  it('allows configured CORS origins and blocks unlisted browser origins', async () => {
    const app = createApp({
      corsOrigins: ['https://eventhub.example.com', 'http://localhost:5173'],
    });

    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://eventhub.example.com');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe(
      'https://eventhub.example.com',
    );

    const blockedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(blockedRes.status).toBe(200);
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('reads allowed origins from CORS_ORIGIN when corsOrigins option is omitted', async () => {
    process.env.CORS_ORIGIN = 'https://prod.example.com';
    const app = createApp();

    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://prod.example.com');
    expect(allowedRes.headers['access-control-allow-origin']).toBe(
      'https://prod.example.com',
    );

    const blockedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://other.example.com');
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });
});
