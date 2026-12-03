/**
 * Outcome of a mock rail settlement attempt.
 *
 * - `ok: true` → mark transfer `settled`
 * - `ok: false, transient: true` → BullMQ retry until attempts exhausted → `failed`
 * - `ok: false, transient: false` → definitive → `failed` immediately (no retry)
 *
 * This is a lab mock, not a real bank/exchange API.
 */
export type SettlementResult = {
  ok: boolean;
  /** When `ok` is false: retryable (transient) vs terminal (definitive). */
  transient: boolean;
  reason?: string;
};
