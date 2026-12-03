import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { TransferRepository } from '../transfers/transfer.repository';
import { TransferStatus } from '../transfers/transfer-status.enum';
import { MockRailService } from './mock-rail.service';
import { SettleJobPayload } from './settlement-queue';
import { SETTLEMENT_QUEUE } from './settlement.constants';

/**
 * BullMQ worker: liquidates one transfer per job (UC4).
 *
 * Only `accepted` | `processing` proceed; `settled` | `failed` are no-ops
 * so a duplicate job cannot charge twice.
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
    const transfer = await this.transfers.findById(transferId);

    if (!transfer) {
      this.logger.warn(`settle job for missing transfer ${transferId}`);
      return;
    }

    if (
      transfer.status === TransferStatus.Settled ||
      transfer.status === TransferStatus.Failed
    ) {
      this.logger.debug(
        `transfer ${transferId} already ${transfer.status} — no-op`,
      );
      return;
    }

    if (
      transfer.status !== TransferStatus.Accepted &&
      transfer.status !== TransferStatus.Processing
    ) {
      this.logger.warn(
        `transfer ${transferId} has unexpected status ${transfer.status}`,
      );
      return;
    }

    await this.transfers.updateStatus(transferId, TransferStatus.Processing);

    const result = await this.mockRail.settle(transfer);
    if (!result.ok) {
      // Phase 6 classifies transient vs definitive; Phase 5 happy path expects ok.
      throw new Error(result.reason ?? 'mock rail settlement failed');
    }

    await this.transfers.updateStatus(transferId, TransferStatus.Settled);
  }
}
