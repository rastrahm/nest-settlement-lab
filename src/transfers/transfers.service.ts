import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { Transfer } from './transfer.entity';
import { TransferRepository } from './transfer.repository';
import { TransferStatus } from './transfer-status.enum';
import { SettlementQueue } from './settlement-queue.stub';

/**
 * Application logic for transfers (UC1 / UC2).
 *
 * Phase 2: persist `accepted` then stub-enqueue. Full idempotent race handling
 * is Phase 3; BullMQ wiring is Phase 4.
 */
@Injectable()
export class TransfersService {
  constructor(
    private readonly transfers: TransferRepository,
    private readonly settlementQueue: SettlementQueue,
  ) {}

  /**
   * Creates a transfer in `accepted` and enqueues settlement **after** persist.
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
