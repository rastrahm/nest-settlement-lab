/**
 * Lifecycle of a transfer in this lab.
 *
 * Flow: `accepted` → `processing` → `settled` | `failed`.
 * Terminal states (`settled`, `failed`) must not be liquidated again.
 */
export enum TransferStatus {
  Accepted = 'accepted',
  Processing = 'processing',
  Settled = 'settled',
  Failed = 'failed',
}
