import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { TransferRepository } from '../src/transfers/transfer.repository';

loadEnv({ path: resolve(process.cwd(), '.env') });

/**
 * Phase 2 — UC1 create transfer, UC2 get transfer.
 * No settlement worker yet; queue is stubbed after persist.
 */
describe('Transfers HTTP (e2e)', () => {
  let app: INestApplication<App>;
  let transfers: TransferRepository;

  const validBody = {
    amount: 42.5,
    currency: 'USD',
    fromAccount: 'acct-a',
    toAccount: 'acct-b',
  };

  beforeAll(async () => {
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
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await transfers.clear();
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
});
