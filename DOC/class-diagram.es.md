# Diagrama de clases — nest-settlement-lab

> Versión EN: [`class-diagram.en.md`](class-diagram.en.md)

Diseño objetivo según convenciones Nest (controllers delgados, lógica en services, DI).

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

## Responsabilidades

| Pieza | Rol |
| --- | --- |
| `TransfersController` | HTTP: validar header/DTO, delegar |
| `TransfersService` | Idempotencia, persistir `accepted`, encolar |
| `TransferRepository` | Acceso Postgres + UNIQUE key |
| `SettlementQueue` | Publicar job BullMQ |
| `SettlementProcessor` | Worker: solo `accepted\|processing` → `settled\|failed` |
| `MockRailService` | Simular rail; distinguir transient vs definitive |

## Reglas de diseño

- Sin `new` de servicios a mano: inyección Nest.
- Un job = liquidar un transfer.
- Encolar **después** de persistir `accepted`.
- El worker no liquida dos veces (check de estado / lock).
