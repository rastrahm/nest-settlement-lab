import { Job } from 'bullmq';
import { Transfer } from '../transfers/transfer.entity';
import { TransferRepository } from '../transfers/transfer.repository';
import { TransferStatus } from '../transfers/transfer-status.enum';
import { MockRailService } from './mock-rail.service';
import { SettleJobPayload } from './settlement-queue';
import { SettlementProcessor } from './settlement.processor';

describe('SettlementProcessor', () => {
  let processor: SettlementProcessor;
  let transfers: {
    withExclusiveSettlement: jest.Mock;
  };
  let mockRail: jest.Mocked<Pick<MockRailService, 'settle'>>;
  let lockedTransfer: Transfer;

  const baseTransfer = {
    id: 'tx-1',
    idempotencyKey: 'k',
    amount: 10,
    currency: 'USD',
    fromAccount: 'a',
    toAccount: 'b',
  };

  function job(attemptsMade = 0, attempts = 3): Job<SettleJobPayload> {
    return {
      data: { transferId: 'tx-1' },
      attemptsMade,
      opts: { attempts },
    } as Job<SettleJobPayload>;
  }

  beforeEach(() => {
    lockedTransfer = {
      ...baseTransfer,
      status: TransferStatus.Accepted,
    } as Transfer;

    transfers = {
      withExclusiveSettlement: jest
        .fn()
        .mockImplementation(async (_id, work) => work(lockedTransfer)),
    };
    mockRail = {
      settle: jest.fn().mockResolvedValue({ ok: true, transient: false }),
    };
    processor = new SettlementProcessor(
      transfers as unknown as TransferRepository,
      mockRail as unknown as MockRailService,
    );
  });

  it('moves accepted → processing → settled on rail OK', async () => {
    await processor.process(job());

    expect(mockRail.settle).toHaveBeenCalledTimes(1);
    expect(lockedTransfer.status).toBe(TransferStatus.Settled);
  });

  it('no-ops when lock helper returns null (already settled/failed)', async () => {
    transfers.withExclusiveSettlement.mockResolvedValue(null);

    await processor.process(job());

    expect(mockRail.settle).not.toHaveBeenCalled();
  });

  it('marks failed on definitive rail error without retry throw', async () => {
    mockRail.settle.mockResolvedValue({
      ok: false,
      transient: false,
      reason: 'rejected',
    });

    await expect(processor.process(job())).resolves.toBeUndefined();
    expect(lockedTransfer.status).toBe(TransferStatus.Failed);
  });

  it('throws on transient error when attempts remain', async () => {
    mockRail.settle.mockResolvedValue({
      ok: false,
      transient: true,
      reason: 'timeout',
    });

    await expect(processor.process(job(0, 3))).rejects.toThrow('timeout');
    expect(lockedTransfer.status).toBe(TransferStatus.Processing);
  });

  it('marks failed when transient errors exhaust attempts', async () => {
    mockRail.settle.mockResolvedValue({
      ok: false,
      transient: true,
      reason: 'timeout',
    });

    await expect(processor.process(job(2, 3))).resolves.toBeUndefined();
    expect(lockedTransfer.status).toBe(TransferStatus.Failed);
  });

  it('double process: second call no-ops after first settled', async () => {
    await processor.process(job());
    expect(lockedTransfer.status).toBe(TransferStatus.Settled);
    expect(mockRail.settle).toHaveBeenCalledTimes(1);

    transfers.withExclusiveSettlement.mockResolvedValue(null);
    await processor.process(job());
    expect(mockRail.settle).toHaveBeenCalledTimes(1);
  });
});
