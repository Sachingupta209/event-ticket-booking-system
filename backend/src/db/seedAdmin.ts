import type Database from 'better-sqlite3';
import { AuthRepository } from '../modules/auth/auth.repository';
import {
  getPasswordValidationError,
  hashPassword,
  normalizeEmail,
} from '../modules/auth/auth.validation';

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
  db: Database.Database,
  input: SeedAdminInput,
): Promise<SeedAdminResult> {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = normalizeEmail(input.email);
  const password = typeof input.password === 'string' ? input.password : '';

  if (!name) {
    throw new Error('Admin name is required');
  }
  if (!email) {
    throw new Error('A valid admin email is required');
  }
  const passwordError = getPasswordValidationError(password);
  if (passwordError) {
    throw new Error(`Admin ${passwordError.toLowerCase()}`);
  }

  const authRepository = new AuthRepository(db);
  const existingUser = authRepository.findByEmail(email);

  if (existingUser) {
    if (existingUser.role !== 'admin') {
      throw new Error(
        'Cannot seed admin: a non-admin user already exists with this email',
      );
    }
    return { created: false, email };
  }

  const passwordHash = await hashPassword(password);
  authRepository.createUser({
    name,
    email,
    passwordHash,
    role: 'admin',
  });

  return { created: true, email };
}
