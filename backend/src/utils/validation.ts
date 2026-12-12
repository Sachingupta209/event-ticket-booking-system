import { AppError } from '../errors/AppError';

/**
 * Checks whether a value is a non-null, non-array plain object.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parses a route parameter string as a positive safe integer ID.
 */
export function parsePositiveIntId(rawId: string, label = 'ID'): number {
  if (!/^\d+$/.test(rawId)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return id;
}
