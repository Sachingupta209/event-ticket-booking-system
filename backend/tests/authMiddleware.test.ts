import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../src/middleware/errorHandler';
import {
  AuthenticatedRequest,
  requireAdmin,
  requireAuth,
} from '../src/middleware/authMiddleware';

const TEST_JWT_SECRET = 'test-middleware-secret';

function createProtectedTestApp() {
  const app = express();
  app.use(express.json());

  app.get(
    '/protected',
    requireAuth(TEST_JWT_SECRET),
    (req: AuthenticatedRequest, res) => {
      res.status(200).json({ user: req.user });
    },
  );

  app.post(
    '/admin-only',
    requireAuth(TEST_JWT_SECRET),
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      res.status(200).json({ ok: true, user: req.user });
    },
  );

  app.use(errorHandler);
  return app;
}

describe('JWT Verification and Admin Permission Middleware', () => {
  it('allows access to a protected route with a valid JWT token', async () => {
    const app = createProtectedTestApp();
    const token = jwt.sign(
      { userId: 1, email: 'user@example.com', role: 'user' },
      TEST_JWT_SECRET,
      { expiresIn: '1h' },
    );

    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      userId: 1,
      email: 'user@example.com',
      role: 'user',
    });
  });

  it('rejects requests with missing or malformed Authorization headers', async () => {
    const app = createProtectedTestApp();

    const missingHeader = await request(app).get('/protected');
    expect(missingHeader.status).toBe(401);
    expect(missingHeader.body.error).toBeTruthy();

    const nonBearer = await request(app)
      .get('/protected')
      .set('Authorization', 'Basic abc123');
    expect(nonBearer.status).toBe(401);
    expect(nonBearer.body.error).toBeTruthy();

    const emptyBearer = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);
    expect(emptyBearer.body.error).toBeTruthy();
  });

  it('rejects invalid or wrongly signed JWT tokens', async () => {
    const app = createProtectedTestApp();

    const malformedToken = await request(app)
      .get('/protected')
      .set('Authorization', 'Bearer not.a.jwt');
    expect(malformedToken.status).toBe(401);
    expect(malformedToken.body.error).toBeTruthy();

    const wrongSecretToken = jwt.sign(
      { userId: 1, email: 'user@example.com', role: 'user' },
      'wrong-secret',
      { expiresIn: '1h' },
    );
    const wrongSignature = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${wrongSecretToken}`);
    expect(wrongSignature.status).toBe(401);
    expect(wrongSignature.body.error).toBeTruthy();
  });

  it('rejects expired JWT tokens', async () => {
    const app = createProtectedTestApp();
    const expiredToken = jwt.sign(
      { userId: 1, email: 'user@example.com', role: 'user' },
      TEST_JWT_SECRET,
      { expiresIn: -10 },
    );

    const response = await request(app)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error).toBeTruthy();
  });

  it('rejects normal users accessing admin-only routes with 403', async () => {
    const app = createProtectedTestApp();
    const userToken = jwt.sign(
      { userId: 2, email: 'normal@example.com', role: 'user' },
      TEST_JWT_SECRET,
      { expiresIn: '1h' },
    );

    const response = await request(app)
      .post('/admin-only')
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(403);
    expect(response.body.error).toBeTruthy();
  });

  it('allows admins to access admin-only routes', async () => {
    const app = createProtectedTestApp();
    const adminToken = jwt.sign(
      { userId: 1, email: 'admin@example.com', role: 'admin' },
      TEST_JWT_SECRET,
      { expiresIn: '1h' },
    );

    const response = await request(app)
      .post('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.user).toMatchObject({
      userId: 1,
      email: 'admin@example.com',
      role: 'admin',
    });
  });
});
