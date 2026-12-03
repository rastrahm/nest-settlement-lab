import { getQueueToken } from '@nestjs/bullmq';
import { Test, TestingModule } from '@nestjs/testing';
import { SettlementQueue } from './settlement-queue';
import {
  SETTLE_JOB,
  SETTLEMENT_BACKOFF_MS,
  SETTLEMENT_MAX_ATTEMPTS,
  SETTLEMENT_QUEUE,
} from './settlement.constants';

describe('SettlementQueue', () => {
  let settlementQueue: SettlementQueue;
  let bullQueue: { add: jest.Mock };

  beforeEach(async () => {
    bullQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettlementQueue,
        {
          provide: getQueueToken(SETTLEMENT_QUEUE),
          useValue: bullQueue,
        },
      ],
    }).compile();

    settlementQueue = module.get(SettlementQueue);
  });

  it('adds a settle job with transferId, stable jobId, and retry policy', async () => {
    await settlementQueue.addSettleJob('transfer-uuid');

    expect(bullQueue.add).toHaveBeenCalledTimes(1);
    expect(bullQueue.add).toHaveBeenCalledWith(
      SETTLE_JOB,
      { transferId: 'transfer-uuid' },
      expect.objectContaining({
        jobId: 'settle-transfer-uuid',
        attempts: SETTLEMENT_MAX_ATTEMPTS,
        backoff: { type: 'fixed', delay: SETTLEMENT_BACKOFF_MS },
      }),
    );
  });
});
