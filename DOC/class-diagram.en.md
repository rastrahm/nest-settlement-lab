# Class diagram — nest-settlement-lab

> ES version: [`class-diagram.es.md`](class-diagram.es.md)

Target design per Nest conventions (thin controllers, logic in services, DI).

```mermaid
classDiagram
  direction TB

  class AppModule {
  }

  class TransfersModule {
  }

  class QueueModule {
  }

  class TransfersController {
    +create(dto, idempotencyKey) TransferResponse
    +findOne(id) TransferResponse
  }

  class TransfersService {
    +create(dto, key) Transfer
    +findById(id) Transfer
  }

  class TransferRepository {
    +findByIdempotencyKey(key) Transfer?
    +findById(id) Transfer?
    +save(transfer) Transfer
    +updateStatus(id, status) Transfer
  }

  class Transfer {
    +id: UUID
    +idempotencyKey: string
    +amount: number
    +currency: string
    +fromAccount: string
    +toAccount: string
    +status: TransferStatus
    +createdAt: Date
    +updatedAt: Date
  }

  class TransferStatus {
    <<enumeration>>
    accepted
    processing
    settled
    failed
  }

  class CreateTransferDto {
    +amount: number
    +currency: string
    +fromAccount: string
    +toAccount: string
  }

  class SettlementQueue {
    +addSettleJob(transferId) void
  }

  class SettlementProcessor {
    +process(job) void
  }

  class MockRailService {
    +settle(transfer) SettlementResult
  }

  class SettlementResult {
    +ok: boolean
    +transient: boolean
    +reason?: string
  }

  AppModule --> TransfersModule
  AppModule --> QueueModule
  TransfersModule --> TransfersController
  TransfersModule --> TransfersService
  TransfersModule --> TransferRepository
  QueueModule --> SettlementQueue
  QueueModule --> SettlementProcessor
  QueueModule --> MockRailService

  TransfersController --> TransfersService
  TransfersController ..> CreateTransferDto
  TransfersService --> TransferRepository
  TransfersService --> SettlementQueue
  TransfersService ..> Transfer
  TransferRepository ..> Transfer
  Transfer --> TransferStatus
  SettlementProcessor --> TransferRepository
  SettlementProcessor --> MockRailService
  MockRailService ..> SettlementResult
```

## Responsibilities

| Piece | Role |
| --- | --- |
| `TransfersController` | HTTP: validate header/DTO, delegate |
| `TransfersService` | Idempotency, persist `accepted`, enqueue |
| `TransferRepository` | Postgres access + UNIQUE key |
| `SettlementQueue` | Publish BullMQ job |
| `SettlementProcessor` | Worker: only `accepted\|processing` → `settled\|failed` |
| `MockRailService` | Simulate rail; distinguish transient vs definitive |

## Design rules

- No manual `new` of services: Nest injection.
- One job = settle one transfer.
- Enqueue **after** persisting `accepted`.
- Worker does not settle twice (status check / lock).
