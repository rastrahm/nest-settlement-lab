# Flow diagram — nest-settlement-lab

> ES version: [`flow-diagram.es.md`](flow-diagram.es.md)

End-to-end view: client → API → persistence → queue → mock settlement.

```mermaid
flowchart LR
  Client[Client / API consumer]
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

## Happy-path sequence (POST)

```mermaid
sequenceDiagram
  participant C as Client
  participant Ctrl as TransfersController
  participant Svc as TransfersService
  participant Repo as TransferRepository
  participant Q as Queue (BullMQ)
  participant W as SettlementProcessor
  participant DB as Postgres

  C->>Ctrl: POST /transfers + Idempotency-Key
  Ctrl->>Svc: create(dto, key)
  Svc->>Repo: findByIdempotencyKey(key)
  alt key already exists
    Repo-->>Svc: existing transfer
    Svc-->>C: same id / status / body
  else new key
    Svc->>Repo: save(status=accepted)
    Repo->>DB: INSERT + UNIQUE(idempotency_key)
    Svc->>Q: add(settle, transferId)
    Svc-->>C: 201 accepted
    Q->>W: settle job
    W->>DB: status → processing
    W->>W: mock rail
    W->>DB: status → settled | failed
  end
```

## Transfer states

```mermaid
stateDiagram-v2
  [*] --> accepted: POST persisted
  accepted --> processing: worker takes job
  processing --> settled: rail OK
  processing --> failed: definitive failure
  processing --> processing: transient retry
  settled --> [*]
  failed --> [*]
```

> Portfolio lab: mocked rail, no real external APIs and no production brokerage.
