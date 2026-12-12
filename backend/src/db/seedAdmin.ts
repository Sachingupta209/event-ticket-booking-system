import bcrypt from 'bcryptjs';
import type Database from 'better-sqlite3';
import { AuthRepository } from '../modules/auth/auth.repository';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 6;
const MAX_BCRYPT_PASSWORD_BYTES = 72;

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
  const email =
    typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!name) {
    throw new Error('Admin name is required');
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    throw new Error('A valid admin email is required');
  }
  if (
    password.length < MIN_PASSWORD_LENGTH ||
    Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_PASSWORD_BYTES
  ) {
    throw new Error(
      `Admin password must be at least ${MIN_PASSWORD_LENGTH} characters and at most ${MAX_BCRYPT_PASSWORD_BYTES} bytes`,
    );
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

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  authRepository.createUser({
    name,
    email,
    passwordHash,
    role: 'admin',
  });

  return { created: true, email };
}
