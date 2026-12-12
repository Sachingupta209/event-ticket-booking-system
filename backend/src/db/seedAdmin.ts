import type Database from 'better-sqlite3';

export interface SeedAdminInput {
  name?: string;
  email?: string;
  password?: string;
}

export interface SeedAdminResult {
  created: boolean;
  email: string;
}

/**
 * Seeds the initial admin user using environment-provided credentials without
 * duplicating accounts or promoting existing normal users.
 */
export async function seedAdmin(
  _db: Database.Database,
  _input: SeedAdminInput,
): Promise<SeedAdminResult> {
  throw new Error('Not implemented');
}
