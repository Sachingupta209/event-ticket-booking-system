import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type Database from 'better-sqlite3';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { initializeDatabase } from '../src/db/database';

const TEST_JWT_SECRET = 'test-jwt-secret-key';

describe('Authentication API (/api/auth)', () => {
  let tempDir: string;
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-auth-test-'));
    const dbPath = path.join(tempDir, 'test.db');
    db = initializeDatabase(dbPath);
    app = createApp({ db, jwtSecret: TEST_JWT_SECRET });
  });

  afterEach(() => {
    if (db && db.open) {
      db.close();
    }
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes the password, and omits password fields from response', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'Password123!',
      });

      expect(response.status).toBe(201);
      expect(response.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(response.body.user.id).toBeTypeOf('number');
      expect(response.body.user).not.toHaveProperty('password');
      expect(response.body.user).not.toHaveProperty('password_hash');
      expect(JSON.stringify(response.body)).not.toContain('Password123!');

      const storedUser = db
        .prepare('SELECT id, email, password_hash, role FROM users WHERE email = ?')
        .get('alice@example.com') as
        | { id: number; email: string; password_hash: string; role: string }
        | undefined;

      expect(storedUser).toBeDefined();
      expect(storedUser!.role).toBe('user');
      expect(storedUser!.password_hash).not.toBe('Password123!');
      expect(storedUser!.password_hash.startsWith('$2')).toBe(true);
      expect(bcrypt.compareSync('Password123!', storedUser!.password_hash)).toBe(true);
    });

    it('rejects registration with a duplicate email', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const duplicate = await request(app).post('/api/auth/register').send({
        name: 'Alice Again',
        email: 'ALICE@example.com',
        password: 'AnotherPassword123!',
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toBeTruthy();

      const countRow = db
        .prepare('SELECT COUNT(*) as count FROM users WHERE email = ?')
        .get('alice@example.com') as { count: number };
      expect(countRow.count).toBe(1);
    });

    it('rejects invalid registration input', async () => {
      const missingFields = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(missingFields.status).toBe(400);
      expect(missingFields.body.error).toBeTruthy();

      const emptyBody = await request(app).post('/api/auth/register').send({});
      expect(emptyBody.status).toBe(400);
      expect(emptyBody.body.error).toBeTruthy();

      const arrayBody = await request(app).post('/api/auth/register').send([]);
      expect(arrayBody.status).toBe(400);
      expect(arrayBody.body.error).toBeTruthy();

      const malformedJson = await request(app)
        .post('/api/auth/register')
        .set('Content-Type', 'application/json')
        .send('{bad json');
      expect(malformedJson.status).toBe(400);
      expect(malformedJson.body.error).toBeTruthy();
    });

    it('rejects passwords exceeding bcrypt 72-byte limit', async () => {
      const asciiTooLong = await request(app).post('/api/auth/register').send({
        name: 'Long Password User',
        email: 'longpw@example.com',
        password: 'a'.repeat(73),
      });
      expect(asciiTooLong.status).toBe(400);
      expect(asciiTooLong.body.error).toBeTruthy();

      // 25 3-byte characters = 75 UTF-8 bytes (> 72 bytes even though length is 25)
      const utf8TooLong = await request(app).post('/api/auth/register').send({
        name: 'UTF8 Password User',
        email: 'utf8pw@example.com',
        password: '€'.repeat(25),
      });
      expect(utf8TooLong.status).toBe(400);
      expect(utf8TooLong.body.error).toBeTruthy();
    });

    it('prevents users from registering as admins', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Privilege Escalator',
        email: 'admin-attempt@example.com',
        password: 'Password123!',
        role: 'admin',
      });

      expect(response.status).toBe(403);
      expect(response.body.error).toBeTruthy();

      const adminCount = db
        .prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'")
        .get() as { count: number };
      expect(adminCount.count).toBe(0);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a registered user with valid credentials, returns a JWT, and omits password fields', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'SecretPassword123!',
      });

      const response = await request(app).post('/api/auth/login').send({
        email: 'Bob@Example.com',
        password: 'SecretPassword123!',
      });

      expect(response.status).toBe(200);
      expect(response.body.token).toBeTypeOf('string');
      expect(response.body.user).toMatchObject({
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'user',
      });
      expect(response.body.user).not.toHaveProperty('password');
      expect(response.body.user).not.toHaveProperty('password_hash');
      expect(JSON.stringify(response.body)).not.toContain('SecretPassword123!');

      const decoded = jwt.verify(response.body.token, TEST_JWT_SECRET) as {
        userId: number;
        email: string;
        role: string;
      };
      expect(decoded.userId).toBe(response.body.user.id);
      expect(decoded.email).toBe('bob@example.com');
      expect(decoded.role).toBe('user');
    });

    it('rejects login with an incorrect password', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'SecretPassword123!',
      });

      const response = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toBeTruthy();
      expect(response.body.token).toBeUndefined();
    });

    it('rejects login for an unregistered email', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toBeTruthy();
      expect(response.body.token).toBeUndefined();
    });

    it('rejects login when email or password is missing', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: '',
        password: '',
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeTruthy();
    });

    it('does not allow a >72-byte password to match a 72-byte password via bcrypt truncation', async () => {
      const exact72 = 'a'.repeat(72);
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Exact 72',
        email: 'exact72@example.com',
        password: exact72,
      });
      expect(registerRes.status).toBe(201);

      const login73 = await request(app).post('/api/auth/login').send({
        email: 'exact72@example.com',
        password: `${exact72}z`,
      });
      expect(login73.status).toBe(401);
      expect(login73.body.token).toBeUndefined();
    });
  });

  describe('App JWT configuration', () => {
    it('throws when auth is enabled with a blank JWT secret', () => {
      expect(() => createApp({ db, jwtSecret: '   ' })).toThrow();
    });
  });
});
