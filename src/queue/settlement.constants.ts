/** BullMQ queue name — one job type: settle a transfer. */
export const SETTLEMENT_QUEUE = 'settlement';

/** Job name processed by SettlementProcessor. */
export const SETTLE_JOB = 'settle';

/**
 * Limited BullMQ attempts for transient rail failures (UC5).
 * Definitive failures mark `failed` immediately without using the full budget.
 */
export const SETTLEMENT_MAX_ATTEMPTS = 3;

/** Fixed backoff between transient retries (lab-friendly, not prod tuning). */
export const SETTLEMENT_BACKOFF_MS = 50;
