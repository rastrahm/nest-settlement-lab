import { getQueueToken } from '@nestjs/bullmq';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Queue } from 'bullmq';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { MockRailService } from '../src/queue/mock-rail.service';
import {
  SETTLE_JOB,
  SETTLEMENT_QUEUE,
} from '../src/queue/settlement.constants';
import { SettleJobPayload } from '../src/queue/settlement-queue';
import { TransferRepository } from '../src/transfers/transfer.repository';
import { startTestRedis, stopTestRedis } from './helpers/test-redis';

loadEnv({ path: resolve(process.cwd(), '.env') });

/**
 * UC1–UC5: HTTP, idempotency, enqueue, settlement, retries, anti double-charge.
 */
describe('Transfers HTTP (e2e)', () => {
  let app: INestApplication<App>;
  let transfers: TransferRepository;
  let settlementQueue: Queue<SettleJobPayload>;
  let mockRail: MockRailService;

  const validBody = {
    amount: 42.5,
    currency: 'USD',
    fromAccount: 'acct-a',
    toAccount: 'acct-b',
  };

  beforeAll(async () => {
    await startTestRedis();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    transfers = app.get(TransferRepository);
    settlementQueue = app.get<Queue<SettleJobPayload>>(
      getQueueToken(SETTLEMENT_QUEUE),
    );
    mockRail = app.get(MockRailService);
  });

  afterAll(async () => {
    await settlementQueue.close();
    await app.close();
    await stopTestRedis();
  });

  beforeEach(async () => {
    mockRail.reset();
    await transfers.clear();
    await settlementQueue.obliterate({ force: true });
  });

  it('POST /transfers with Idempotency-Key returns 201 accepted', async () => {
    const res = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-key-1')
      .send(validBody)
      .expect(201);

    expect(res.body).toMatchObject({
      idempotencyKey: 'e2e-key-1',
      amount: 42.5,
      currency: 'USD',
      fromAccount: 'acct-a',
      toAccount: 'acct-b',
      status: 'accepted',
    });
    expect(res.body.id).toEqual(expect.any(String));
  });

  it('POST /transfers without Idempotency-Key returns 400', async () => {
    await request(app.getHttpServer())
      .post('/transfers')
      .send(validBody)
      .expect(400);
  });

  it('POST /transfers with invalid body returns 400', async () => {
    await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-key-bad')
      .send({ amount: -1, currency: '' })
      .expect(400);
  });

  it('GET /transfers/:id returns 200 with current status', async () => {
    const created = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-key-get')
      .send(validBody)
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/transfers/${created.body.id}`)
      .expect(200);

    expect(res.body.id).toBe(created.body.id);
    expect(res.body.status).toBe('accepted');
  });

  it('GET /transfers/:id with unknown id returns 404', async () => {
    await request(app.getHttpServer())
      .get('/transfers/00000000-0000-4000-8000-000000000099')
      .expect(404);
  });

  it('UC3: same Idempotency-Key twice returns same id and body (one row)', async () => {
    const first = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-idem-same')
      .send(validBody)
      .expect(201);

    const second = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-idem-same')
      .send(validBody)
      .expect(201);

    expect(second.body.id).toBe(first.body.id);
    expect(second.body).toMatchObject({
      idempotencyKey: 'e2e-idem-same',
      amount: 42.5,
      currency: 'USD',
      fromAccount: 'acct-a',
      toAccount: 'acct-b',
      status: 'accepted',
    });

    const byKey = await transfers.findByIdempotencyKey('e2e-idem-same');
    expect(byKey?.id).toBe(first.body.id);
  });

  it('UC3: concurrent POSTs with same key yield a single row', async () => {
    const key = 'e2e-idem-race';
    const [a, b] = await Promise.all([
      request(app.getHttpServer())
        .post('/transfers')
        .set('Idempotency-Key', key)
        .send(validBody),
      request(app.getHttpServer())
        .post('/transfers')
        .set('Idempotency-Key', key)
        .send(validBody),
    ]);

    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.body.id).toBe(b.body.id);

    const row = await transfers.findByIdempotencyKey(key);
    expect(row?.id).toBe(a.body.id);
  });

  it('Phase 4: new POST enqueues exactly one settle job', async () => {
    const res = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-enqueue-once')
      .send(validBody)
      .expect(201);

    const job = await settlementQueue.getJob(`settle-${res.body.id}`);
    expect(job).toBeDefined();
    expect(job?.data.transferId).toBe(res.body.id);
  });

  it('Phase 4: idempotent retry does not enqueue a second job', async () => {
    const first = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-enqueue-idem')
      .send(validBody)
      .expect(201);

    await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-enqueue-idem')
      .send(validBody)
      .expect(201);

    const job = await settlementQueue.getJob(`settle-${first.body.id}`);
    expect(job).toBeDefined();
    expect(job?.data.transferId).toBe(first.body.id);

    // Stable jobId collapses duplicates even if add were called twice.
    const delayed = await settlementQueue.getDelayedCount();
    const waiting = await settlementQueue.getWaitingCount();
    const active = await settlementQueue.getActiveCount();
    const completed = await settlementQueue.getCompletedCount();
    expect(delayed + waiting + active + completed).toBe(1);
  });

  it('Phase 5 UC4: POST then worker settles transfer', async () => {
    const created = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-settle-happy')
      .send(validBody)
      .expect(201);

    const settled = await waitForTransferStatus(
      app,
      created.body.id,
      'settled',
    );
    expect(settled.status).toBe('settled');
    expect(settled.id).toBe(created.body.id);
  });

  it('Phase 6 UC5: transient rail failure retries then settles', async () => {
    mockRail.configureFailures(1, 'transient');

    const created = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-transient-ok')
      .send(validBody)
      .expect(201);

    const settled = await waitForTransferStatus(
      app,
      created.body.id,
      'settled',
      80,
    );
    expect(settled.status).toBe('settled');
    expect(mockRail.getSettleCallCount()).toBeGreaterThanOrEqual(2);
  });

  it('Phase 6 UC5: definitive rail failure marks failed without retry storm', async () => {
    mockRail.configureFailures(1, 'definitive');

    const created = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-definitive-fail')
      .send(validBody)
      .expect(201);

    const failed = await waitForTransferStatus(
      app,
      created.body.id,
      'failed',
      80,
    );
    expect(failed.status).toBe('failed');
    expect(mockRail.getSettleCallCount()).toBe(1);
  });

  it('Phase 6 UC5: duplicate job does not liquidate twice', async () => {
    const created = await request(app.getHttpServer())
      .post('/transfers')
      .set('Idempotency-Key', 'e2e-double-job')
      .send(validBody)
      .expect(201);

    await waitForTransferStatus(app, created.body.id, 'settled');
    expect(mockRail.getSettleCallCount()).toBe(1);

    await settlementQueue.add(
      SETTLE_JOB,
      { transferId: created.body.id },
      { jobId: `settle-dup-${created.body.id}` },
    );

    await new Promise((resolve) => setTimeout(resolve, 300));

    const again = await request(app.getHttpServer())
      .get(`/transfers/${created.body.id}`)
      .expect(200);
    expect(again.body.status).toBe('settled');
    expect(mockRail.getSettleCallCount()).toBe(1);
  });
});

async function waitForTransferStatus(
  app: INestApplication<App>,
  id: string,
  status: string,
  attempts = 50,
): Promise<{ id: string; status: string }> {
  for (let i = 0; i < attempts; i++) {
    const res = await request(app.getHttpServer()).get(`/transfers/${id}`);
    if (res.status === 200 && res.body.status === status) {
      return res.body;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`timeout waiting for transfer ${id} status=${status}`);
}
