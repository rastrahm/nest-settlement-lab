import { Controller, Get } from '@nestjs/common';

/**
 * Liveness probe for local/lab use — does not check Postgres or Redis yet.
 * Phase 0 only verifies that the Nest process boots and serves HTTP.
 */
@Controller('health')
export class HealthController {
  /**
   * @returns Fixed payload used by smoke tests and Compose-based demos.
   */
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
