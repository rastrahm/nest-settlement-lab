import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import { QueryFailedError } from 'typeorm';
import { Transfer } from './transfer.entity';
import { TransferRepository } from './transfer.repository';
import { TransferStatus } from './transfer-status.enum';

loadEnv({ path: resolve(process.cwd(), '.env.test') });
loadEnv({ path: resolve(process.cwd(), '.env') });

/**
 * Phase 1 integration tests against Postgres (settlement_lab_test).
 * Requires local DB credentials from .env / .env.test.
 */
describe('TransferRepository (integration)', () => {
  let repository: TransferRepository;
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: process.env.DATABASE_HOST ?? 'localhost',
          port: Number(process.env.DATABASE_PORT ?? 5432),
          username: process.env.DATABASE_USER ?? 'settlement',
          password: process.env.DATABASE_PASSWORD ?? 'settlement',
          database:
            process.env.DATABASE_NAME_TEST ?? 'settlement_lab_test',
          autoLoadEntities: true,
          synchronize: true,
        }),
        TypeOrmModule.forFeature([Transfer]),
      ],
      providers: [TransferRepository],
    }).compile();

    repository = moduleRef.get(TransferRepository);
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  beforeEach(async () => {
    await repository.clear();
  });

  function buildTransfer(
    overrides: Partial<Transfer> = {},
  ): Omit<Transfer, 'id' | 'createdAt' | 'updatedAt'> {
    return {
      idempotencyKey: overrides.idempotencyKey ?? 'key-1',
      amount: overrides.amount ?? 100.5,
      currency: overrides.currency ?? 'USD',
      fromAccount: overrides.fromAccount ?? 'acct-from',
      toAccount: overrides.toAccount ?? 'acct-to',
      status: overrides.status ?? TransferStatus.Accepted,
    };
  }

  it('saves a transfer in accepted status and finds it by id', async () => {
    const saved = await repository.save(buildTransfer());

    expect(saved.id).toBeDefined();
    expect(saved.status).toBe(TransferStatus.Accepted);

    const found = await repository.findById(saved.id);
    expect(found).not.toBeNull();
    expect(found?.id).toBe(saved.id);
    expect(found?.idempotencyKey).toBe('key-1');
    expect(Number(found?.amount)).toBe(100.5);
  });

  it('finds a transfer by idempotency key', async () => {
    await repository.save(buildTransfer({ idempotencyKey: 'idem-abc' }));

    const found = await repository.findByIdempotencyKey('idem-abc');
    expect(found).not.toBeNull();
    expect(found?.idempotencyKey).toBe('idem-abc');
  });

  it('enforces UNIQUE on idempotency_key', async () => {
    await repository.save(buildTransfer({ idempotencyKey: 'dup-key' }));

    await expect(
      repository.save(buildTransfer({ idempotencyKey: 'dup-key' })),
    ).rejects.toBeInstanceOf(QueryFailedError);

    await expect(
      repository.save(buildTransfer({ idempotencyKey: 'dup-key' })),
    ).rejects.toMatchObject({
      driverError: expect.objectContaining({ code: '23505' }),
    });
  });

  it('updates status by id', async () => {
    const saved = await repository.save(buildTransfer());

    const updated = await repository.updateStatus(
      saved.id,
      TransferStatus.Processing,
    );

    expect(updated.status).toBe(TransferStatus.Processing);
    const found = await repository.findById(saved.id);
    expect(found?.status).toBe(TransferStatus.Processing);
  });
});
