import { RedisMemoryServer } from 'redis-memory-server';

let server: RedisMemoryServer | undefined;

/**
 * Starts an embedded Redis for e2e when no system Redis is available.
 * Sets REDIS_HOST / REDIS_PORT before Nest BullModule connects.
 */
export async function startTestRedis(): Promise<void> {
  if (server) {
    return;
  }

  server = await RedisMemoryServer.create();
  process.env.REDIS_HOST = await server.getHost();
  process.env.REDIS_PORT = String(await server.getPort());
}

export async function stopTestRedis(): Promise<void> {
  if (!server) {
    return;
  }
  await server.stop();
  server = undefined;
}
