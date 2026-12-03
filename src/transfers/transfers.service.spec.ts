import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { SettlementQueue } from '../queue/settlement-queue';
import { Transfer } from './transfer.entity';
import { TransferRepository } from './transfer.repository';
import { TransferStatus } from './transfer-status.enum';
import { TransfersService } from './transfers.service';

describe('TransfersService', () => {
  let service: TransfersService;
  let transfers: jest.Mocked<
    Pick<TransferRepository, 'save' | 'findById' | 'findByIdempotencyKey'>
  >;
  let queue: jest.Mocked<Pick<SettlementQueue, 'addSettleJob'>>;

  const dto: CreateTransferDto = {
    amount: 10,
    currency: 'USD',
    fromAccount: 'a',
    toAccount: 'b',
  };

  const existing = {
    id: 'uuid-existing',
    idempotencyKey: 'k1',
    status: TransferStatus.Accepted,
    ...dto,
  } as Transfer;

  beforeEach(async () => {
    transfers = {
      save: jest.fn(),
      findById: jest.fn(),
      findByIdempotencyKey: jest.fn(),
    };
    queue = {
      addSettleJob: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransfersService,
        { provide: TransferRepository, useValue: transfers },
        { provide: SettlementQueue, useValue: queue },
      ],
    }).compile();

    service = module.get(TransfersService);
  });

  it('persists accepted then enqueues settle job when key is new', async () => {
    transfers.findByIdempotencyKey.mockResolvedValue(null);
    const saved = {
      id: 'uuid-1',
      idempotencyKey: 'k1',
      status: TransferStatus.Accepted,
      ...dto,
    } as Transfer;
    transfers.save.mockResolvedValue(saved);

    const result = await service.create(dto, 'k1');

    expect(transfers.save).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: 'k1',
        status: TransferStatus.Accepted,
      }),
    );
    expect(queue.addSettleJob).toHaveBeenCalledWith('uuid-1');
    expect(result.status).toBe(TransferStatus.Accepted);
  });

  it('returns existing transfer for same key without insert or enqueue', async () => {
    transfers.findByIdempotencyKey.mockResolvedValue(existing);

    const result = await service.create(dto, 'k1');

    expect(result).toBe(existing);
    expect(transfers.save).not.toHaveBeenCalled();
    expect(queue.addSettleJob).not.toHaveBeenCalled();
  });

  it('on UNIQUE race, retry-reads by key and does not enqueue again', async () => {
    transfers.findByIdempotencyKey
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing);

    const driverError = Object.assign(new Error('duplicate key'), {
      code: '23505',
    });
    const uniqueError = new QueryFailedError('INSERT', [], driverError);
    transfers.save.mockRejectedValue(uniqueError);

    const result = await service.create(dto, 'k1');

    expect(result).toBe(existing);
    expect(transfers.findByIdempotencyKey).toHaveBeenCalledTimes(2);
    expect(queue.addSettleJob).not.toHaveBeenCalled();
  });

  it('rejects missing Idempotency-Key before persist', async () => {
    await expect(service.create(dto, '  ')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(transfers.save).not.toHaveBeenCalled();
    expect(queue.addSettleJob).not.toHaveBeenCalled();
  });

  it('findById throws when missing', async () => {
    transfers.findById.mockResolvedValue(null);
    await expect(service.findById('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
