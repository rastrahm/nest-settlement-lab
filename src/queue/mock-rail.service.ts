import { Injectable } from '@nestjs/common';
import { Transfer } from '../transfers/transfer.entity';
import { SettlementResult } from './settlement-result';

export type MockRailFailureMode = 'transient' | 'definitive';

/**
 * Lab mock of a bank/exchange settlement rail (not a real external API).
 *
 * Default: always OK. Tests may call `configureFailures` to exercise UC5:
 * - **transient** — temporary rail blip; safe to retry
 * - **definitive** — business rejection; do not retry
 */
@Injectable()
export class MockRailService {
  private failuresRemaining = 0;
  private failureMode: MockRailFailureMode | null = null;
  private settleCalls = 0;

  /** Test/lab helper to script the next N failures, then succeed. */
  configureFailures(count: number, mode: MockRailFailureMode): void {
    this.failuresRemaining = count;
    this.failureMode = mode;
  }

  /** Clears scripted failures and call counter (e2e beforeEach). */
  reset(): void {
    this.failuresRemaining = 0;
    this.failureMode = null;
    this.settleCalls = 0;
  }

  /** How many times `settle` was invoked (anti double-charge checks). */
  getSettleCallCount(): number {
    return this.settleCalls;
  }

  /**
   * Simulates moving money for the transfer.
   * @returns SettlementResult classifying ok / transient / definitive
   */
  async settle(_transfer: Transfer): Promise<SettlementResult> {
    this.settleCalls += 1;

    if (this.failuresRemaining > 0 && this.failureMode) {
      this.failuresRemaining -= 1;
      const transient = this.failureMode === 'transient';
      return {
        ok: false,
        transient,
        reason: transient ? 'mock transient rail failure' : 'mock definitive rail failure',
      };
    }

    return { ok: true, transient: false };
  }
}
