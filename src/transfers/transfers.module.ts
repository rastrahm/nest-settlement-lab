import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Transfer } from './transfer.entity';
import { TransferRepository } from './transfer.repository';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';

/**
 * Transfers feature: HTTP + idempotent create.
 * SettlementQueue comes from global QueueModule (AppModule).
 */
@Module({
  imports: [TypeOrmModule.forFeature([Transfer])],
  controllers: [TransfersController],
  providers: [TransferRepository, TransfersService],
  exports: [TransferRepository, TransfersService, TypeOrmModule],
})
export class TransfersModule {}
