/**
 * Extracts the SQLite error code (e.g. SQLITE_CONSTRAINT_UNIQUE) if present.
 */
export function getSqliteErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}
