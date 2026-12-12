import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { afterEach, describe, expect, it } from 'vitest';
import { initializeDatabase } from '../src/db/database';

describe('Database Initialization and Schema Constraints', () => {
  const tempDirs: string[] = [];
  const openDbs: Database.Database[] = [];

  function createTestDbPath(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-db-test-'));
    tempDirs.push(dir);
    return path.join(dir, 'test.db');
  }

  function openTrackedDb(dbPath: string): Database.Database {
    const db = initializeDatabase(dbPath);
    openDbs.push(db);
    return db;
  }

  afterEach(() => {
    while (openDbs.length > 0) {
      const db = openDbs.pop();
      if (db && db.open) {
        db.close();
      }
    }

    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('creates a file-based SQLite database and enables foreign keys', () => {
    const dbPath = createTestDbPath();
    const db = openTrackedDb(dbPath);

    expect(fs.existsSync(dbPath)).toBe(true);

    const fkPragma = db.pragma('foreign_keys', { simple: true });
    expect(fkPragma).toBe(1);
  });

  it('creates users, events, and bookings tables', () => {
    const db = openTrackedDb(createTestDbPath());

    const rows = db
      .prepare(
        `SELECT name FROM sqlite_master
         WHERE type = 'table' AND name IN ('users', 'events', 'bookings')
         ORDER BY name`,
      )
      .all() as Array<{ name: string }>;

    expect(rows.map((r) => r.name)).toEqual(['bookings', 'events', 'users']);
  });

  it('enforces unique email and valid role on users table', () => {
    const db = openTrackedDb(createTestDbPath());

    const insertUser = db.prepare(
      `INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)`,
    );
    insertUser.run('Alice', 'alice@example.com', 'hashed-pw-1');

    const created = db
      .prepare(`SELECT role FROM users WHERE email = ?`)
      .get('alice@example.com') as { role: string };
    expect(created.role).toBe('user');

    expect(() => {
      insertUser.run('Alice Clone', 'alice@example.com', 'hashed-pw-2');
    }).toThrow();

    expect(() => {
      db.prepare(
        `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`,
      ).run('Bad Role', 'badrole@example.com', 'hashed-pw-3', 'superadmin');
    }).toThrow();
  });

  it('enforces unique event_code, integer-only paise/seats, and non-negative constraints on events table', () => {
    const db = openTrackedDb(createTestDbPath());

    const insertEvent = db.prepare(
      `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );

    insertEvent.run(
      'EVT-001',
      'Rock Concert',
      'City Arena',
      'concert',
      '2026-12-25T18:00:00.000Z',
      49900, // 499.00 INR in integer paise
      100,
    );

    expect(() => {
      insertEvent.run(
        'EVT-001',
        'Duplicate Code Concert',
        'Other Arena',
        'concert',
        '2026-12-26T18:00:00.000Z',
        25000,
        50,
      );
    }).toThrow();

    expect(() => {
      insertEvent.run(
        'EVT-NEG-PRICE',
        'Invalid Price',
        'Hall A',
        'conference',
        '2026-12-27T10:00:00.000Z',
        -100,
        10,
      );
    }).toThrow();

    expect(() => {
      insertEvent.run(
        'EVT-FRAC-PRICE',
        'Fractional Paise Price',
        'Hall A',
        'conference',
        '2026-12-27T10:00:00.000Z',
        499.5,
        10,
      );
    }).toThrow();

    expect(() => {
      insertEvent.run(
        'EVT-NEG-SEATS',
        'Invalid Seats',
        'Hall B',
        'sports',
        '2026-12-28T10:00:00.000Z',
        10000,
        -1,
      );
    }).toThrow();

    expect(() => {
      insertEvent.run(
        'EVT-FRAC-SEATS',
        'Fractional Seats',
        'Hall B',
        'sports',
        '2026-12-28T10:00:00.000Z',
        10000,
        10.5,
      );
    }).toThrow();
  });

  it('enforces foreign key, whole-number ticket/price, status, and delete restriction constraints on bookings table', () => {
    const db = openTrackedDb(createTestDbPath());

    const userRes = db
      .prepare(`INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)`)
      .run('Bob', 'bob@example.com', 'hashed-pw');
    const eventRes = db
      .prepare(
        `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        'EVT-100',
        'Tech Conf',
        'Convention Center',
        'conference',
        '2026-12-30T09:00:00.000Z',
        150000, // 1500.00 INR in integer paise
        50,
      );

    const userId = Number(userRes.lastInsertRowid);
    const eventId = Number(eventRes.lastInsertRowid);

    // Rejects booking with non-existent user_id
    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES (?, ?, ?, ?)`,
      ).run(9999, eventId, 2, 300000);
    }).toThrow();

    // Rejects booking with non-existent event_id
    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES (?, ?, ?, ?)`,
      ).run(userId, 9999, 2, 300000);
    }).toThrow();

    // Rejects booking with tickets < 1
    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES (?, ?, ?, ?)`,
      ).run(userId, eventId, 0, 0);
    }).toThrow();

    // Rejects booking with fractional ticket quantity
    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES (?, ?, ?, ?)`,
      ).run(userId, eventId, 1.5, 225000);
    }).toThrow();

    // Rejects booking with negative total_price
    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES (?, ?, ?, ?)`,
      ).run(userId, eventId, 1, -500);
    }).toThrow();

    // Rejects booking with fractional total_price in paise
    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES (?, ?, ?, ?)`,
      ).run(userId, eventId, 1, 1500.5);
    }).toThrow();

    // Rejects invalid status
    expect(() => {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status) VALUES (?, ?, ?, ?, ?)`,
      ).run(userId, eventId, 1, 150000, 'pending');
    }).toThrow();

    // Accepts valid booking and defaults status to confirmed
    const bookingRes = db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price) VALUES (?, ?, ?, ?)`,
      )
      .run(userId, eventId, 2, 300000);

    const booking = db
      .prepare(`SELECT status, total_price FROM bookings WHERE id = ?`)
      .get(Number(bookingRes.lastInsertRowid)) as { status: string; total_price: number };
    expect(booking.status).toBe('confirmed');
    expect(booking.total_price).toBe(300000);

    // Prevents deleting an event that already has booking records
    expect(() => {
      db.prepare(`DELETE FROM events WHERE id = ?`).run(eventId);
    }).toThrow();
  });

  it('preserves existing data when initialized multiple times', () => {
    const dbPath = createTestDbPath();
    const firstDb = openTrackedDb(dbPath);

    firstDb
      .prepare(`INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)`)
      .run('Charlie', 'charlie@example.com', 'hashed-pw');
    firstDb.close();

    const secondDb = openTrackedDb(dbPath);
    const user = secondDb
      .prepare(`SELECT name, email FROM users WHERE email = ?`)
      .get('charlie@example.com') as { name: string; email: string } | undefined;

    expect(user).toEqual({
      name: 'Charlie',
      email: 'charlie@example.com',
    });
  });
});
