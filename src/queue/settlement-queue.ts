import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { SETTLE_JOB, SETTLEMENT_QUEUE } from './settlement.constants';

export type SettleJobPayload = {
  transferId: string;
};

/**
 * Publishes settlement jobs to BullMQ.
 *
 * Must be called **after** persisting `accepted` (see TransfersService.create).
 * `jobId` is derived from transfer id so accidental double-adds collapse to one job.
 */
@Injectable()
export class SettlementQueue {
  constructor(
    @InjectQueue(SETTLEMENT_QUEUE) private readonly queue: Queue<SettleJobPayload>,
  ) {}

  async addSettleJob(transferId: string): Promise<void> {
    await this.queue.add(
      SETTLE_JOB,
      { transferId },
      {
        jobId: `settle-${transferId}`,
        removeOnComplete: 100,
        removeOnFail: 100,
      },
    );
  }
}
