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

  /** Test helper: wipe table between integration cases. */
  async clear(): Promise<void> {
    await this.repo.clear();
  }
}
