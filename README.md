# nest-settlement-lab

Lab chico de portafolio para demostrar **NestJS + idempotencia + cola + reintentos** (idea de brecha money-movement / Phantom). Inspirado en ideas de `pasarela` (Rust); **no es un clone ni brokerage real**.

Plan por fases: [`DOC/plan-fases.md`](DOC/plan-fases.md). Diseño: carpeta [`DOC/`](DOC/).

## Requisitos

- Node.js **>= 20.11** (ver `.nvmrc`)
- Docker + Docker Compose (Postgres 16 + Redis 7)

## Fase 0 (actual)

Esqueleto Nest, smoke `GET /health`, Compose para deps. Dominio transfers / BullMQ: fases siguientes.

## Setup

```bash
nvm use        # o cualquier Node 20+
cp .env.example .env
npm install
docker compose up -d
npm run start:dev
```

Health:

```bash
curl -s http://localhost:3000/health
# {"status":"ok"}
```

## Tests

```bash
npm test           # unit (Jest)
npm run test:e2e   # smoke e2e
```

## Alcance / honestidad

- Sí: `POST /transfers` + `Idempotency-Key`, estados `accepted → processing → settled|failed`, BullMQ mock, tests de no doble liquidación (fases posteriores).
- No: UI Next.js, OAuth completo, Kafka, Solidity, mainnet, marketplace, multi-tenant, “framework genérico”.
- Esto es un **lab de portafolio**, no money-movement de producción.
