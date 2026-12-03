import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SettlementQueue } from './settlement-queue';
import { SETTLEMENT_QUEUE } from './settlement.constants';

/**
 * BullMQ producer for settlement jobs (Phase 4).
 * Global so TransfersModule can inject SettlementQueue without re-running forRoot.
 * Worker/processor arrives in Phase 5 — jobs wait in Redis until then.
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
  ],
  providers: [SettlementQueue],
  exports: [SettlementQueue, BullModule],
})
export class QueueModule {}
