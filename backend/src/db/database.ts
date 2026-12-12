import type Database from 'better-sqlite3';

/**
 * Opens or initializes a file-based SQLite database and creates schema tables.
 */
export function initializeDatabase(_dbPath: string): Database.Database {
  throw new Error('Not implemented');
}
