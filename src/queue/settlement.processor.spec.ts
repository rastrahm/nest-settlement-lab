import { Job } from 'bullmq';
import { Transfer } from '../transfers/transfer.entity';
import { TransferRepository } from '../transfers/transfer.repository';
import { TransferStatus } from '../transfers/transfer-status.enum';
import { MockRailService } from './mock-rail.service';
import { SettleJobPayload } from './settlement-queue';
import { SettlementProcessor } from './settlement.processor';

describe('SettlementProcessor', () => {
  let processor: SettlementProcessor;
  let transfers: jest.Mocked<
    Pick<TransferRepository, 'findById' | 'updateStatus'>
  >;
  let mockRail: jest.Mocked<Pick<MockRailService, 'settle'>>;

  const baseTransfer = {
    id: 'tx-1',
    idempotencyKey: 'k',
    amount: 10,
    currency: 'USD',
    fromAccount: 'a',
    toAccount: 'b',
  };

  function job(): Job<SettleJobPayload> {
    return { data: { transferId: 'tx-1' } } as Job<SettleJobPayload>;
  }

  beforeEach(() => {
    transfers = {
      findById: jest.fn(),
      updateStatus: jest.fn().mockImplementation(async (_id, status) => ({
        ...baseTransfer,
        status,
      })),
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
    transfers.findById.mockResolvedValue({
      ...baseTransfer,
      status: TransferStatus.Accepted,
    } as Transfer);

    await processor.process(job());

    expect(transfers.updateStatus).toHaveBeenNthCalledWith(
      1,
      'tx-1',
      TransferStatus.Processing,
    );
    expect(mockRail.settle).toHaveBeenCalledTimes(1);
    expect(transfers.updateStatus).toHaveBeenNthCalledWith(
      2,
      'tx-1',
      TransferStatus.Settled,
    );
  });

  it('no-ops when already settled (no second rail call)', async () => {
    transfers.findById.mockResolvedValue({
      ...baseTransfer,
      status: TransferStatus.Settled,
    } as Transfer);

    await processor.process(job());

    expect(mockRail.settle).not.toHaveBeenCalled();
    expect(transfers.updateStatus).not.toHaveBeenCalled();
  });

  it('no-ops when already failed', async () => {
    transfers.findById.mockResolvedValue({
      ...baseTransfer,
      status: TransferStatus.Failed,
    } as Transfer);

    await processor.process(job());

    expect(mockRail.settle).not.toHaveBeenCalled();
    expect(transfers.updateStatus).not.toHaveBeenCalled();
  });
});
