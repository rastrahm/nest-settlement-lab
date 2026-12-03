# nest-settlement-lab

Lab chico de portafolio para demostrar **NestJS + idempotencia + cola + reintentos** (idea de brecha money-movement / Phantom). Inspirado en ideas de `pasarela` (Rust); **no es un clone ni brokerage real**.

Plan por fases: [`DOC/plan-fases.md`](DOC/plan-fases.md). Diseño: carpeta [`DOC/`](DOC/).

## Requisitos

- Node.js **>= 20.11** (ver `.nvmrc`)
- Postgres 16+ (local o `docker compose`)
- Redis 7 (Compose, local, o embebido en tests)

## Fase actual: 4 — cola BullMQ

- `QueueModule` + `SettlementQueue` publican job `settle` **después** de persistir `accepted`
- Reintento idempotente no encola de nuevo
- Worker/liquidación: Fase 5 (los jobs quedan en waiting hasta entonces)
- Tests e2e usan Redis embebido (`redis-memory-server`) si no hay Redis de sistema

## Setup

```bash
nvm use        # o cualquier Node 20+
cp .env.example .env
npm install

# Opción A — Postgres local (lab): crear rol/DB settlement / settlement_lab / settlement_lab_test
# Opción B — Docker (si tenés docker):
docker compose up -d

npm run start:dev
```

Health:

```bash
curl -s http://localhost:3000/health
# {"status":"ok"}
```

Crear / consultar transfer (Phase 2):

```bash
curl -s -X POST http://localhost:3000/transfers \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-1' \
  -d '{"amount":10.5,"currency":"USD","fromAccount":"a","toAccount":"b"}'

curl -s http://localhost:3000/transfers/<id>
```

## Tests

```bash
npm test           # unit + integración repo (usa settlement_lab_test)
npm run test:e2e   # smoke health (usa DATABASE_NAME de .env)
```

## Alcance / honestidad

- Sí: `POST /transfers` + `Idempotency-Key`, estados `accepted → processing → settled|failed`, BullMQ mock, tests de no doble liquidación (fases posteriores).
- No: UI Next.js, OAuth completo, Kafka, Solidity, mainnet, marketplace, multi-tenant, “framework genérico”.
- Esto es un **lab de portafolio**, no money-movement de producción.
- `TYPEORM_SYNC=true` es conveniencia de lab, no estrategia de migraciones de producción.
