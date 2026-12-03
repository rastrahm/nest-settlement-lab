import { QueryFailedError } from 'typeorm';

/** Postgres unique_violation — used for Idempotency-Key races. */
const PG_UNIQUE_VIOLATION = '23505';

/**
 * Detects a UNIQUE constraint failure from TypeORM/pg.
 * Callers should retry-read by idempotency key instead of failing the request.
 */
export function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: string } | undefined;
  return driverError?.code === PG_UNIQUE_VIOLATION;
}
