import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { TransfersModule } from './transfers/transfers.module';

/**
 * Root module for nest-settlement-lab.
 * Queue / settlement worker modules land in later authorized phases.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    DatabaseModule,
    HealthModule,
    TransfersModule,
  ],
})
export class AppModule {}
