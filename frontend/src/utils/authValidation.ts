const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const MAX_BCRYPT_PASSWORD_BYTES = 72;

export function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed || !EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  if (getUtf8ByteLength(password) > MAX_BCRYPT_PASSWORD_BYTES) {
    return `Password must not exceed ${MAX_BCRYPT_PASSWORD_BYTES} bytes.`;
  }
  return null;
}

export function validateLoginForm(email: string, password: string): string | null {
  const emailError = validateEmail(email);
  if (emailError) {
    return emailError;
  }
  if (!password) {
    return 'Password is required.';
  }
  return null;
}

export function validateRegisterForm(
  name: string,
  email: string,
  password: string,
): string | null {
  if (!name.trim()) {
    return 'Full name is required.';
  }
  const emailError = validateEmail(email);
  if (emailError) {
    return emailError;
  }
  return validateNewPassword(password);
}
