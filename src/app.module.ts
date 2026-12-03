import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { QueueModule } from './queue/queue.module';
import { TransfersModule } from './transfers/transfers.module';

/**
 * Root module for nest-settlement-lab.
 * Settlement worker (Phase 5) will consume jobs published by QueueModule.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    DatabaseModule,
    QueueModule,
    HealthModule,
    TransfersModule,
  ],
})
export class AppModule {}
