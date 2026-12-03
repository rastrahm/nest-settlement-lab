import { Injectable } from '@nestjs/common';
import { Transfer } from '../transfers/transfer.entity';
import { SettlementResult } from './settlement-result';

/**
 * Lab mock of a bank/exchange settlement rail.
 * Not a real external API — always succeeds in Phase 5 unless overridden in tests.
 */
@Injectable()
export class MockRailService {
  /**
   * Simulates moving money for the transfer.
   * @returns `{ ok: true }` for the happy path used by UC4.
   */
  async settle(_transfer: Transfer): Promise<SettlementResult> {
    return { ok: true, transient: false };
  }
}
