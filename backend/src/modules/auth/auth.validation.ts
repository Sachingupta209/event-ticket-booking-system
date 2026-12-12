import bcrypt from 'bcryptjs';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const BCRYPT_SALT_ROUNDS = 10;
export const MIN_PASSWORD_LENGTH = 6;
// bcrypt silently truncates inputs beyond 72 UTF-8 bytes
export const MAX_BCRYPT_PASSWORD_BYTES = 72;

/**
 * Normalizes and validates an email input string. Returns null if invalid.
 */
export function normalizeEmail(rawEmail: unknown): string | null {
  if (typeof rawEmail !== 'string') {
    return null;
  }
  const normalized = rawEmail.trim().toLowerCase();
  return EMAIL_REGEX.test(normalized) ? normalized : null;
}

/**
 * Checks whether a password exceeds bcrypt's 72 UTF-8 byte input limit.
 */
export function exceedsBcryptByteLimit(password: string): boolean {
  return Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_PASSWORD_BYTES;
}

/**
 * Validates a new password against minimum length and bcrypt byte-length limits.
 */
export function getPasswordValidationError(rawPassword: unknown): string | null {
  const password = typeof rawPassword === 'string' ? rawPassword : '';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`;
  }
  if (exceedsBcryptByteLimit(password)) {
    return `Password must not exceed ${MAX_BCRYPT_PASSWORD_BYTES} bytes`;
  }
  return null;
}

/**
 * Hashes a validated plaintext password using bcrypt.
 */
export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}
