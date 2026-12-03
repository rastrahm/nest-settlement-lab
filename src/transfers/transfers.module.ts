import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SettlementQueue } from './settlement-queue.stub';
import { Transfer } from './transfer.entity';
import { TransferRepository } from './transfer.repository';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';

/**
 * Transfers feature module.
 * Phase 2: HTTP + service + persistence; settlement queue is still a stub.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Transfer])],
  controllers: [TransfersController],
  providers: [TransferRepository, TransfersService, SettlementQueue],
  exports: [TransferRepository, TransfersService, TypeOrmModule],
})
export class TransfersModule {}
