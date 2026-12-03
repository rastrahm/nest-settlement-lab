import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { TransferRepository } from '../transfers/transfer.repository';
import { TransferStatus } from '../transfers/transfer-status.enum';
import { MockRailService } from './mock-rail.service';
import { SettleJobPayload } from './settlement-queue';
import {
  SETTLEMENT_MAX_ATTEMPTS,
  SETTLEMENT_QUEUE,
} from './settlement.constants';

type SettlementDecision =
  | { type: 'done' }
  | { type: 'retry'; reason: string };

/**
 * BullMQ worker: liquidates one transfer per job (UC4 / UC5).
 *
 * - Row lock via `withExclusiveSettlement` → one liquidation across workers
 * - Transient rail failure → throw for BullMQ retry (until attempts exhausted)
 * - Definitive rail failure → `failed` immediately (no retry)
 */
@Processor(SETTLEMENT_QUEUE)
export class SettlementProcessor extends WorkerHost {
  private readonly logger = new Logger(SettlementProcessor.name);

  constructor(
    private readonly transfers: TransferRepository,
    private readonly mockRail: MockRailService,
  ) {
    super();
  }

  async process(job: Job<SettleJobPayload>): Promise<void> {
    const { transferId } = job.data;
    const maxAttempts = job.opts.attempts ?? SETTLEMENT_MAX_ATTEMPTS;
    const attemptNumber = job.attemptsMade + 1;
    const isLastAttempt = attemptNumber >= maxAttempts;

    const decision = await this.transfers.withExclusiveSettlement(
      transferId,
      async (transfer) => {
        transfer.status = TransferStatus.Processing;

        const result = await this.mockRail.settle(transfer);
        if (result.ok) {
          transfer.status = TransferStatus.Settled;
          return { type: 'done' } satisfies SettlementDecision;
        }

        if (!result.transient || isLastAttempt) {
          transfer.status = TransferStatus.Failed;
          this.logger.warn(
            `transfer ${transferId} marked failed (${result.transient ? 'attempts exhausted' : 'definitive'}): ${result.reason ?? 'unknown'}`,
          );
          return { type: 'done' } satisfies SettlementDecision;
        }

        return {
          type: 'retry',
          reason: result.reason ?? 'transient rail failure',
        } satisfies SettlementDecision;
      },
    );

    if (decision === null) {
      this.logger.debug(
        `settle job for ${transferId} no-op (missing or already terminal)`,
      );
      return;
    }

    if (decision.type === 'retry') {
      throw new Error(decision.reason);
    }
  }
}
