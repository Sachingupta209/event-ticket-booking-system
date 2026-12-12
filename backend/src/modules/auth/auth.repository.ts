import type Database from 'better-sqlite3';
import { UserRole, UserRow } from './auth.types';

export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

const USER_COLUMNS = 'id, name, email, password_hash, role, created_at';

/**
 * Encapsulates SQLite queries for user persistence.
 */
export class AuthRepository {
  constructor(private readonly db: Database.Database) {}

  findByEmail(email: string): UserRow | undefined {
    return this.db
      .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE email = ?`)
      .get(email) as UserRow | undefined;
  }

  findById(id: number): UserRow | undefined {
    return this.db
      .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`)
      .get(id) as UserRow | undefined;
  }

  createUser(record: CreateUserRecord): UserRow {
    const result = this.db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES (?, ?, ?, ?)`,
      )
      .run(record.name, record.email, record.passwordHash, record.role);

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created user');
    }

    return created;
  }
}
