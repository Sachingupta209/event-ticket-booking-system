import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import type Database from 'better-sqlite3';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { initializeDatabase } from '../src/db/database';
import { seedAdmin } from '../src/db/seedAdmin';

const TEST_JWT_SECRET = 'test-seed-jwt-secret';

describe('Admin Seed Script (seedAdmin)', () => {
  let tempDir: string;
  let db: Database.Database;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-seed-test-'));
    db = initializeDatabase(path.join(tempDir, 'test.db'));
  });

  afterEach(() => {
    if (db && db.open) {
      db.close();
    }
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('creates an admin account with a hashed password from provided environment config', async () => {
    const result = await seedAdmin(db, {
      name: 'Platform Admin',
      email: 'Admin@Example.com',
      password: 'AdminPassword123!',
    });

    expect(result).toEqual({
      created: true,
      email: 'admin@example.com',
    });

    const row = db
      .prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?')
      .get('admin@example.com') as
      | { id: number; name: string; email: string; password_hash: string; role: string }
      | undefined;

    expect(row).toBeDefined();
    expect(row!.name).toBe('Platform Admin');
    expect(row!.role).toBe('admin');
    expect(row!.password_hash).not.toBe('AdminPassword123!');
    expect(bcrypt.compareSync('AdminPassword123!', row!.password_hash)).toBe(true);

    // Seeded admin can log in and receive an admin JWT
    const app = createApp({ db, jwtSecret: TEST_JWT_SECRET });
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTypeOf('string');
    expect(loginRes.body.user.role).toBe('admin');
  });

  it('does not create duplicate admin accounts when run multiple times', async () => {
    await seedAdmin(db, {
      name: 'Platform Admin',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });

    const secondRun = await seedAdmin(db, {
      name: 'Platform Admin',
      email: 'ADMIN@example.com',
      password: 'AdminPassword123!',
    });

    expect(secondRun).toEqual({
      created: false,
      email: 'admin@example.com',
    });

    const countRow = db
      .prepare('SELECT COUNT(*) as count FROM users WHERE email = ?')
      .get('admin@example.com') as { count: number };
    expect(countRow.count).toBe(1);
  });

  it('does not promote an existing normal user to admin', async () => {
    const app = createApp({ db, jwtSecret: TEST_JWT_SECRET });
    await request(app).post('/api/auth/register').send({
      name: 'Normal User',
      email: 'user@example.com',
      password: 'UserPassword123!',
    });

    await expect(
      seedAdmin(db, {
        name: 'Fake Admin',
        email: 'user@example.com',
        password: 'AdminPassword123!',
      }),
    ).rejects.toThrow(/non-admin/i);

    const row = db
      .prepare('SELECT role FROM users WHERE email = ?')
      .get('user@example.com') as { role: string };
    expect(row.role).toBe('user');
  });

  it('rejects missing or invalid admin seed configuration', async () => {
    await expect(
      seedAdmin(db, {
        name: '',
        email: 'admin@example.com',
        password: 'AdminPassword123!',
      }),
    ).rejects.toThrow(/name/i);

    await expect(
      seedAdmin(db, {
        name: 'Admin',
        email: 'not-an-email',
        password: 'AdminPassword123!',
      }),
    ).rejects.toThrow(/email/i);

    await expect(
      seedAdmin(db, {
        name: 'Admin',
        email: 'admin@example.com',
        password: '123',
      }),
    ).rejects.toThrow(/password/i);
  });
});
