import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Transfer } from '../transfers/transfer.entity';
import { TransferRepository } from '../transfers/transfer.repository';
import { MockRailService } from './mock-rail.service';
import { SettlementProcessor } from './settlement.processor';
import { SettlementQueue } from './settlement-queue';
import { SETTLEMENT_QUEUE } from './settlement.constants';

/**
 * BullMQ settlement queue: producer + worker with limited retries (UC4/UC5).
 * Global so TransfersModule can inject SettlementQueue without re-running forRoot.
 */
@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: Number(config.get<string>('REDIS_PORT', '6379')),
        },
      }),
    }),
    BullModule.registerQueue({
      name: SETTLEMENT_QUEUE,
    }),
    TypeOrmModule.forFeature([Transfer]),
  ],
  providers: [
    SettlementQueue,
    TransferRepository,
    MockRailService,
    SettlementProcessor,
  ],
  exports: [SettlementQueue, BullModule, MockRailService],
})
export class QueueModule {}
