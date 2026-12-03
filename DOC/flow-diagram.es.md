# Diagrama de flujo — nest-settlement-lab

> Versión EN: [`flow-diagram.en.md`](flow-diagram.en.md)

Vista de extremo a extremo: cliente → API → persistencia → cola → liquidación mock.

```mermaid
flowchart LR
  Client[Cliente / API consumer]
  API[NestJS API]
  PG[(Postgres)]
  Redis[(Redis / BullMQ)]
  Worker[Settlement Worker]
  Rail[Mock rail<br/>bank/exchange]

  Client -->|POST /transfers<br/>Idempotency-Key| API
  Client -->|GET /transfers/:id| API
  API -->|insert accepted / lookup key| PG
  API -->|enqueue settle job| Redis
  Redis -->|consume job| Worker
  Worker -->|read / update status| PG
  Worker -->|settle mock| Rail
```

## Secuencia feliz (POST)

```mermaid
sequenceDiagram
  participant C as Cliente
  participant Ctrl as TransfersController
  participant Svc as TransfersService
  participant Repo as TransferRepository
  participant Q as Queue (BullMQ)
  participant W as SettlementProcessor
  participant DB as Postgres

  C->>Ctrl: POST /transfers + Idempotency-Key
  Ctrl->>Svc: create(dto, key)
  Svc->>Repo: findByIdempotencyKey(key)
  alt key ya existe
    Repo-->>Svc: transfer existente
    Svc-->>C: mismo id / status / body
  else key nueva
    Svc->>Repo: save(status=accepted)
    Repo->>DB: INSERT + UNIQUE(idempotency_key)
    Svc->>Q: add(settle, transferId)
    Svc-->>C: 201 accepted
    Q->>W: job settle
    W->>DB: status → processing
    W->>W: mock rail
    W->>DB: status → settled | failed
  end
```

## Estados del transfer

```mermaid
stateDiagram-v2
  [*] --> accepted: POST persistido
  accepted --> processing: worker toma job
  processing --> settled: rail OK
  processing --> failed: fallo definitivo
  processing --> processing: reintento transient
  settled --> [*]
  failed --> [*]
```

> Lab de portafolio: rail mockeado, sin APIs externas reales ni brokerage de producción.
