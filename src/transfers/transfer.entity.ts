import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TransferStatus } from './transfer-status.enum';

/**
 * Persisted transfer for the settlement lab.
 *
 * `idempotencyKey` is UNIQUE so retries with the same client key map to one row
 * (and one expected liquidation), not duplicate money movement.
 */
@Entity({ name: 'transfers' })
export class Transfer {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /**
   * Client-supplied Idempotency-Key. Unique constraint is the DB-level
   * backstop for concurrent POSTs (race → conflict → retry read).
   */
  @Column({ name: 'idempotency_key', type: 'varchar', length: 255, unique: true })
  idempotencyKey!: string;

  @Column({
    type: 'numeric',
    precision: 18,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => parseFloat(value),
    },
  })
  amount!: number;

  @Column({ type: 'varchar', length: 16 })
  currency!: string;

  @Column({ name: 'from_account', type: 'varchar', length: 255 })
  fromAccount!: string;

  @Column({ name: 'to_account', type: 'varchar', length: 255 })
  toAccount!: string;

  @Column({
    type: 'enum',
    enum: TransferStatus,
    default: TransferStatus.Accepted,
  })
  status!: TransferStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
