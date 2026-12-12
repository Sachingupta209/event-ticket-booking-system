import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../../errors/AppError';
import { AuthRepository } from './auth.repository';
import {
  AuthTokenPayload,
  LoginInput,
  PublicUser,
  RegisterInput,
  UserRow,
} from './auth.types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 6;
// bcrypt silently truncates inputs beyond 72 UTF-8 bytes
const MAX_BCRYPT_PASSWORD_BYTES = 72;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toPublicUser(user: UserRow): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
  };
}

function normalizeEmail(rawEmail: unknown): string | null {
  if (typeof rawEmail !== 'string') {
    return null;
  }
  const normalized = rawEmail.trim().toLowerCase();
  return EMAIL_REGEX.test(normalized) ? normalized : null;
}

function isSqliteUniqueError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE'
  );
}

/**
 * Handles user registration, credential verification, and JWT issuance.
 */
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: jwt.SignOptions['expiresIn'] = '1d',
  ) {
    if (!jwtSecret || jwtSecret.trim() === '') {
      throw new Error('JWT secret is required');
    }
  }

  async register(input: RegisterInput): Promise<PublicUser> {
    if (!isPlainObject(input)) {
      throw new AppError('Invalid request body', 400);
    }

    if (input.role !== undefined && input.role !== 'user') {
      throw new AppError('Admin registration is not allowed', 403);
    }

    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const email = normalizeEmail(input.email);
    const password = typeof input.password === 'string' ? input.password : '';

    if (!name) {
      throw new AppError('Name is required', 400);
    }
    if (!email) {
      throw new AppError('A valid email is required', 400);
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new AppError(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`,
        400,
      );
    }
    if (Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_PASSWORD_BYTES) {
      throw new AppError(
        `Password must not exceed ${MAX_BCRYPT_PASSWORD_BYTES} bytes`,
        400,
      );
    }

    const existingUser = this.authRepository.findByEmail(email);
    if (existingUser) {
      throw new AppError('An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    try {
      const created = this.authRepository.createUser({
        name,
        email,
        passwordHash,
        role: 'user',
      });
      return toPublicUser(created);
    } catch (error) {
      if (isSqliteUniqueError(error)) {
        throw new AppError('An account with this email already exists', 409);
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<{ token: string; user: PublicUser }> {
    if (!isPlainObject(input)) {
      throw new AppError('Invalid request body', 400);
    }

    const email = normalizeEmail(input.email);
    const password = typeof input.password === 'string' ? input.password : '';

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    if (Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_PASSWORD_BYTES) {
      throw new AppError('Invalid email or password', 401);
    }

    const user = this.authRepository.findByEmail(email);
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      throw new AppError('Invalid email or password', 401);
    }

    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn,
    });

    return {
      token,
      user: toPublicUser(user),
    };
  }
}
