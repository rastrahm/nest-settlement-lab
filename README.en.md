# nest-settlement-lab

Small portfolio lab demonstrating **NestJS + idempotency + queue + retries** (money-movement / Phantom-style gap). Inspired by ideas from `pasarela` (Rust); **not a clone and not real brokerage**.

[README en español](README.es.md)

## Documentation

| Doc (EN) | Doc (ES) | Contents |
| --- | --- | --- |
| [`DOC/phase-plan.en.md`](DOC/phase-plan.en.md) | [`DOC/phase-plan.es.md`](DOC/phase-plan.es.md) | TDD phased plan (0–7) |
| [`DOC/use-cases.en.md`](DOC/use-cases.en.md) | [`DOC/use-cases.es.md`](DOC/use-cases.es.md) | UC1–UC5 |
| [`DOC/flow-diagram.en.md`](DOC/flow-diagram.en.md) | [`DOC/flow-diagram.es.md`](DOC/flow-diagram.es.md) | End-to-end sequence and states |
| [`DOC/flowcharts.en.md`](DOC/flowcharts.en.md) | [`DOC/flowcharts.es.md`](DOC/flowcharts.es.md) | Idempotency and worker |
| [`DOC/class-diagram.en.md`](DOC/class-diagram.en.md) | [`DOC/class-diagram.es.md`](DOC/class-diagram.es.md) | Modules and responsibilities |

## What it does

1. `POST /transfers` with `Idempotency-Key` → persists `accepted` and enqueues a BullMQ job
2. Same key → same `id`/body (no second row, no second job)
3. Worker: `accepted → processing → settled | failed` via `MockRailService` (lab mock)
4. Transient → limited retries; definitive → `failed`; row lock → no double settlement

States: `accepted → processing → settled | failed`.

## Requirements

- Node.js **>= 20.11** (`.nvmrc`)
- Postgres 16+ (local or Compose)
- Redis 7 (local, Compose, or embedded in tests via `redis-memory-server`)

## Setup

```bash
nvm use
cp .env.example .env
npm install

# Postgres: settlement role/DB + settlement_lab (+ settlement_lab_test for tests)
# Redis at REDIS_HOST:REDIS_PORT (or docker compose up -d if you have Docker)

npm run start:dev
```

Reference schema: [`src/transfers/schema/001_create_transfers.sql`](src/transfers/schema/001_create_transfers.sql).  
`TYPEORM_SYNC=true` is a lab convenience, not a production migration strategy.

## Demo (checklist)

### 1. Health

```bash
curl -s http://localhost:3000/health
# {"status":"ok"}
```

### 2. Create transfer → poll until settled

```bash
curl -s -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-1' \
  -d '{"amount":10.5,"currency":"USD","fromAccount":"acct-a","toAccount":"acct-b"}'
# → id, status: "accepted"

# Repeat GET until status is settled (async worker)
curl -s http://localhost:3000/transfers/<id>
# → status: "settled"
```

### 3. Idempotency (same key)

```bash
curl -s -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-1' \
  -d '{"amount":10.5,"currency":"USD","fromAccount":"acct-a","toAccount":"acct-b"}'
# → same id and body as the first POST
```

### 4. API errors

```bash
# Missing Idempotency-Key → 400
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -d '{"amount":10,"currency":"USD","fromAccount":"a","toAccount":"b"}'

# Unknown id → 404
curl -s -o /dev/null -w '%{http_code}\n' \
  http://localhost:3000/transfers/00000000-0000-4000-8000-000000000099
```

## Tests

```bash
npm test           # unit + repo integration (Postgres settlement_lab_test)
npm run test:e2e   # HTTP + BullMQ (embedded Redis if needed)
```

Minimum criteria (`nest-transfers`):

- Same `Idempotency-Key` twice → same `id` and body
- Double job / workers → a single settlement

## Stack

- NestJS 11 + TypeORM + Postgres
- BullMQ + Redis (`QueueModule` / `SettlementProcessor`)
- Jest unit + e2e

## Scope / honesty

**In scope (lab):** idempotency, queue, retries, mock rail, anti double-charge tests.

**Out of scope:** Next.js UI, OAuth, Kafka, Solidity, mainnet, marketplace, multi-tenant, generic framework, production brokerage or money-movement.

Portfolio / lab — do not claim production readiness.
