import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Transfer } from './transfer.entity';
import { TransferStatus } from './transfer-status.enum';

/**
 * Postgres access for transfers.
 *
 * UNIQUE on `idempotency_key` is enforced here via the entity; callers that
 * hit a conflict should retry-read by key (Phase 3), not insert again.
 */
@Injectable()
export class TransferRepository {
  constructor(
    @InjectRepository(Transfer)
    private readonly repo: Repository<Transfer>,
  ) {}

  /** Lookup used by idempotent POST /transfers. */
  findByIdempotencyKey(key: string): Promise<Transfer | null> {
    return this.repo.findOne({ where: { idempotencyKey: key } });
  }

  findById(id: string): Promise<Transfer | null> {
    return this.repo.findOne({ where: { id } });
  }

  /**
   * Inserts a new transfer. Throws TypeORM `QueryFailedError` (SQLSTATE 23505)
   * when `idempotency_key` already exists.
   */
  save(
    transfer: Omit<Transfer, 'id' | 'createdAt' | 'updatedAt'> &
      Partial<Pick<Transfer, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<Transfer> {
    const entity = this.repo.create(transfer);
    return this.repo.save(entity);
  }

  async updateStatus(id: string, status: TransferStatus): Promise<Transfer> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundException(`Transfer ${id} not found`);
    }
    existing.status = status;
    return this.repo.save(existing);
  }

  /**
   * Runs settlement work under a row lock so two workers cannot liquidate twice.
   * Returns `null` when the transfer is missing or already terminal / not settleable.
   * Mutate `transfer.status` inside `work`; changes are saved when `work` returns.
   */
  async withExclusiveSettlement<T>(
    id: string,
    work: (transfer: Transfer) => Promise<T>,
  ): Promise<T | null> {
    return this.repo.manager.transaction(async (manager) => {
      const transfer = await manager.findOne(Transfer, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!transfer) {
        return null;
      }

      if (
        transfer.status === TransferStatus.Settled ||
        transfer.status === TransferStatus.Failed
      ) {
        return null;
      }

      if (
        transfer.status !== TransferStatus.Accepted &&
        transfer.status !== TransferStatus.Processing
      ) {
        return null;
      }

      const result = await work(transfer);
      await manager.save(transfer);
      return result;
    });
  }

  /** Test helper: wipe table between integration cases. */
  async clear(): Promise<void> {
    await this.repo.clear();
  }
}
