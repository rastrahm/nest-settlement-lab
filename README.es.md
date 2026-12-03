# nest-settlement-lab

Lab chico de portafolio para demostrar **NestJS + idempotencia + cola + reintentos** (idea de brecha money-movement / Phantom). Inspirado en ideas de `pasarela` (Rust); **no es un clone ni brokerage real**.

[English README](README.en.md)

## Documentación

| Doc (ES) | Doc (EN) | Contenido |
| --- | --- | --- |
| [`DOC/phase-plan.es.md`](DOC/phase-plan.es.md) | [`DOC/phase-plan.en.md`](DOC/phase-plan.en.md) | Plan TDD por fases (0–7) |
| [`DOC/use-cases.es.md`](DOC/use-cases.es.md) | [`DOC/use-cases.en.md`](DOC/use-cases.en.md) | UC1–UC5 |
| [`DOC/flow-diagram.es.md`](DOC/flow-diagram.es.md) | [`DOC/flow-diagram.en.md`](DOC/flow-diagram.en.md) | Secuencia E2E y estados |
| [`DOC/flowcharts.es.md`](DOC/flowcharts.es.md) | [`DOC/flowcharts.en.md`](DOC/flowcharts.en.md) | Idempotencia y worker |
| [`DOC/class-diagram.es.md`](DOC/class-diagram.es.md) | [`DOC/class-diagram.en.md`](DOC/class-diagram.en.md) | Módulos y responsabilidades |

## Qué hace

1. `POST /transfers` con header `Idempotency-Key` → persiste `accepted` y encola job BullMQ
2. Misma key → mismo `id`/cuerpo (sin segunda fila ni segundo job)
3. Worker: `accepted → processing → settled | failed` vía `MockRailService` (mock de lab)
4. Transient → reintentos limitados; definitive → `failed`; lock de fila → no doble liquidación

Estados: `accepted → processing → settled | failed`.

## Requisitos

- Node.js **>= 20.11** (`.nvmrc`)
- Postgres 16+ (local o Compose)
- Redis 7 (local, Compose, o embebido en tests vía `redis-memory-server`)

## Setup

```bash
nvm use
cp .env.example .env
npm install

# Postgres: rol/DB settlement + settlement_lab (+ settlement_lab_test para tests)
# Redis en REDIS_HOST:REDIS_PORT (o docker compose up -d si tenés Docker)

npm run start:dev
```

Schema de referencia: [`src/transfers/schema/001_create_transfers.sql`](src/transfers/schema/001_create_transfers.sql).  
`TYPEORM_SYNC=true` es conveniencia de lab, no migraciones de producción.

## Demo (checklist)

### 1. Health

```bash
curl -s http://localhost:3000/health
# {"status":"ok"}
```

### 2. Crear transfer → consultar hasta settled

```bash
curl -s -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-1' \
  -d '{"amount":10.5,"currency":"USD","fromAccount":"acct-a","toAccount":"acct-b"}'
# → id, status: "accepted"

# Repetir GET hasta status settled (worker async)
curl -s http://localhost:3000/transfers/<id>
# → status: "settled"
```

### 3. Idempotencia (misma key)

```bash
curl -s -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-1' \
  -d '{"amount":10.5,"currency":"USD","fromAccount":"acct-a","toAccount":"acct-b"}'
# → mismo id y cuerpo que el primer POST
```

### 4. Errores de API

```bash
# Sin Idempotency-Key → 400
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -d '{"amount":10,"currency":"USD","fromAccount":"a","toAccount":"b"}'

# Id inexistente → 404
curl -s -o /dev/null -w '%{http_code}\n' \
  http://localhost:3000/transfers/00000000-0000-4000-8000-000000000099
```

## Tests

```bash
npm test           # unit + integración repo (Postgres settlement_lab_test)
npm run test:e2e   # HTTP + BullMQ (Redis embebido si hace falta)
```

Criterios mínimos (`nest-transfers`):

- Misma `Idempotency-Key` dos veces → mismo `id` y cuerpo
- Doble job / workers → una sola liquidación

## Stack

- NestJS 11 + TypeORM + Postgres
- BullMQ + Redis (`QueueModule` / `SettlementProcessor`)
- Jest unit + e2e

## Alcance / honestidad

**Sí (lab):** idempotencia, cola, reintentos, mock rail, tests anti doble cargo.

**No:** UI Next.js, OAuth, Kafka, Solidity, mainnet, marketplace, multi-tenant, framework genérico, brokerage o money-movement de producción.

Portafolio / lab — no afirmar readiness de producción.
