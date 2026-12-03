import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Transfer } from './transfer.entity';
import { TransferRepository } from './transfer.repository';

/**
 * Phase 1: persistence only (entity + repository).
 * HTTP controller / service arrive in Phase 2.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Transfer])],
  providers: [TransferRepository],
  exports: [TransferRepository, TypeOrmModule],
})
export class TransfersModule {}
