# Flowcharts — nest-settlement-lab

> ES version: [`flowcharts.es.md`](flowcharts.es.md)

Detailed decisions: idempotent creation and settlement with retries.

## 1. POST /transfers (idempotency)

```mermaid
flowchart TD
  A([Start: POST /transfers]) --> B{Idempotency-Key<br/>header present?}
  B -->|No| B1[400 Bad Request]
  B1 --> Z([End])
  B -->|Yes| C[Find transfer by key]
  C --> D{Exists?}
  D -->|Yes| E[Return same id / status / body]
  E --> Z
  D -->|No| F[Persist transfer status=accepted]
  F --> G{UNIQUE conflict<br/>race?}
  G -->|Yes| H[Retry read by key]
  H --> E
  G -->|No| I[Enqueue settle job]
  I --> J[Respond 201 accepted]
  J --> Z
```

## 2. Settlement worker

```mermaid
flowchart TD
  A([Start: settle job]) --> B[Load transfer by id]
  B --> C{Current status?}
  C -->|settled / failed| D[No-op: already settled]
  D --> Z([End job OK])
  C -->|accepted / processing| E[Mark processing]
  E --> F[Call MockRailService]
  F --> G{Rail result?}
  G -->|OK| H[status = settled]
  H --> Z
  G -->|Transient failure| I{BullMQ attempts<br/>remaining?}
  I -->|Yes| J[Rethrow / fail job<br/>for retry]
  J --> R([End job FAIL → retry])
  I -->|No| K[status = failed]
  K --> Z
  G -->|Definitive failure| K
```

## 3. GET /transfers/:id

```mermaid
flowchart TD
  A([Start: GET /transfers/:id]) --> B[Find by id]
  B --> C{Exists?}
  C -->|No| D[404 Not Found]
  C -->|Yes| E[200 + transfer body]
  D --> Z([End])
  E --> Z
```

## Operational notes

- BullMQ attempts are **limited**; transient retries, definitive closes as `failed`.
- Double job / two workers: status check / lock prevents double settlement.
- Mocked rail: no real banking APIs.
