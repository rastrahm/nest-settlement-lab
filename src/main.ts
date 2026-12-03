import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/**
 * HTTP entrypoint. Defaults to PORT 3000 for local lab demos.
 * Postgres and Redis are expected via Docker Compose (see README) but are
 * not wired in Phase 0.
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
