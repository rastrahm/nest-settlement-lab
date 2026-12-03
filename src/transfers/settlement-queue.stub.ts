import { Injectable, Logger } from '@nestjs/common';

/**
 * Phase 2 stub for the settlement queue.
 *
 * Real BullMQ publishing lands in Phase 4 (`QueueModule`). Callers must still
 * invoke this **after** persisting `accepted` so the order stays correct.
 */
@Injectable()
export class SettlementQueue {
  private readonly logger = new Logger(SettlementQueue.name);

  async addSettleJob(transferId: string): Promise<void> {
    this.logger.debug(
      `stub enqueue settle job for transfer ${transferId} (BullMQ in Phase 4)`,
    );
  }
}
