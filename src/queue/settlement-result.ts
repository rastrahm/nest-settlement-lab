/**
 * Outcome of a mock rail settlement attempt.
 *
 * Phase 5 uses `ok: true` (happy path). Transient vs definitive failures
 * are exercised in Phase 6 — this is not a real bank/exchange API.
 */
export type SettlementResult = {
  ok: boolean;
  /** When `ok` is false: retryable (transient) vs terminal (definitive). */
  transient: boolean;
  reason?: string;
};
