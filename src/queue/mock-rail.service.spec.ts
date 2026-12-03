import { Transfer } from '../transfers/transfer.entity';
import { TransferStatus } from '../transfers/transfer-status.enum';
import { MockRailService } from './mock-rail.service';

describe('MockRailService', () => {
  it('returns ok for the Phase 5 happy path (not a real bank API)', async () => {
    const rail = new MockRailService();
    const result = await rail.settle({
      id: 'tx-1',
      status: TransferStatus.Processing,
    } as Transfer);

    expect(result).toEqual({ ok: true, transient: false });
  });
});
