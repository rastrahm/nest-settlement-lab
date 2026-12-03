import { Transfer } from '../transfers/transfer.entity';
import { TransferStatus } from '../transfers/transfer-status.enum';
import { MockRailService } from './mock-rail.service';

describe('MockRailService', () => {
  const transfer = {
    id: 'tx-1',
    status: TransferStatus.Processing,
  } as Transfer;

  it('returns ok by default (lab mock, not a real bank API)', async () => {
    const rail = new MockRailService();
    await expect(rail.settle(transfer)).resolves.toEqual({
      ok: true,
      transient: false,
    });
    expect(rail.getSettleCallCount()).toBe(1);
  });

  it('scripts transient then ok', async () => {
    const rail = new MockRailService();
    rail.configureFailures(1, 'transient');

    await expect(rail.settle(transfer)).resolves.toMatchObject({
      ok: false,
      transient: true,
    });
    await expect(rail.settle(transfer)).resolves.toEqual({
      ok: true,
      transient: false,
    });
  });

  it('scripts definitive failure', async () => {
    const rail = new MockRailService();
    rail.configureFailures(1, 'definitive');

    await expect(rail.settle(transfer)).resolves.toMatchObject({
      ok: false,
      transient: false,
    });
  });
});
