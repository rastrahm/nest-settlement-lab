import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

/** Registers the Phase 0 health endpoint. */
@Module({
  controllers: [HealthController],
})
export class HealthModule {}
