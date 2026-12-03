import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { SettlementQueue } from '../queue/settlement-queue';
import { isUniqueViolation } from './is-unique-violation';
import { Transfer } from './transfer.entity';
import { TransferRepository } from './transfer.repository';
import { TransferStatus } from './transfer-status.enum';

/**
 * Application logic for transfers (UC1 / UC2 / UC3).
 * Settlement jobs are published to BullMQ after a successful new insert.
 */
@Injectable()
export class TransfersService {
  constructor(
    private readonly transfers: TransferRepository,
    private readonly settlementQueue: SettlementQueue,
  ) {}

  /**
   * Idempotent create (flujograma POST):
   * 1. lookup by Idempotency-Key
   * 2. if missing → insert `accepted`
   * 3. on UNIQUE race → retry read by key
   * 4. enqueue settle **only** after a successful new insert (never on replay)
   *
   * @param dto Validated transfer payload
   * @param idempotencyKey Required Idempotency-Key header value
   */
  async create(
    dto: CreateTransferDto,
    idempotencyKey: string | undefined,
  ): Promise<Transfer> {
    const key = idempotencyKey?.trim();
    if (!key) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const existing = await this.transfers.findByIdempotencyKey(key);
    if (existing) {
      return existing;
    }

    try {
      const transfer = await this.transfers.save({
        idempotencyKey: key,
        amount: dto.amount,
        currency: dto.currency,
        fromAccount: dto.fromAccount,
        toAccount: dto.toAccount,
        status: TransferStatus.Accepted,
      });

      // Persist first, then enqueue — never reverse this order.
      await this.settlementQueue.addSettleJob(transfer.id);
      return transfer;
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }

      const raced = await this.transfers.findByIdempotencyKey(key);
      if (raced) {
        // Winner already persisted (and enqueued); do not enqueue again.
        return raced;
      }

      throw error;
    }
  }

  /** UC2: read current status without side effects. */
  async findById(id: string): Promise<Transfer> {
    const transfer = await this.transfers.findById(id);
    if (!transfer) {
      throw new NotFoundException(`Transfer ${id} not found`);
    }
    return transfer;
  }
}
