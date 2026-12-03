import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';

/**
 * Root module for nest-settlement-lab.
 * Transfers / queue modules land in later authorized phases.
 */
@Module({
  imports: [HealthModule],
})
export class AppModule {}
