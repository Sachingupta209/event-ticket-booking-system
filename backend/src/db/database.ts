import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    venue TEXT NOT NULL,
    category TEXT NOT NULL,
    date_time TEXT NOT NULL,
    ticket_price INTEGER NOT NULL CHECK (typeof(ticket_price) = 'integer' AND ticket_price >= 0),
    seats_available INTEGER NOT NULL CHECK (typeof(seats_available) = 'integer' AND seats_available >= 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
    tickets INTEGER NOT NULL CHECK (typeof(tickets) = 'integer' AND tickets >= 1),
    total_price INTEGER NOT NULL CHECK (typeof(total_price) = 'integer' AND total_price >= 0),
    status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
    booked_at TEXT NOT NULL DEFAULT (datetime('now')),
    cancelled_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_events_date_time ON events(date_time);
  CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_event_id ON bookings(event_id);
`;

/**
 * Opens a file-based SQLite database, enables foreign key enforcement,
 * and idempotently creates the application tables and indexes.
 */
export function initializeDatabase(dbPath: string): Database.Database {
  if (!dbPath || dbPath.trim() === '' || dbPath === ':memory:') {
    throw new Error('A file-based SQLite database path is required');
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(SCHEMA_SQL);

  return db;
}
