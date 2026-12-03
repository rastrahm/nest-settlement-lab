# Use cases — nest-settlement-lab

> ES version: [`use-cases.es.md`](use-cases.es.md)

## Actor diagram

```mermaid
flowchart LR
  Client[API client]
  System[(nest-settlement-lab)]
  Redis[(BullMQ / Redis)]
  PG[(Postgres)]

  Client -->|UC1, UC2, UC3| System
  System --> PG
  System --> Redis
```

```mermaid
flowchart TB
  subgraph actors
    C[Client]
  end

  subgraph system["System: settlement lab"]
    UC1((UC1 Create transfer))
    UC2((UC2 Get transfer))
    UC3((UC3 Idempotent retry))
    UC4((UC4 Settle transfer))
    UC5((UC5 Fail and retry))
  end

  C --> UC1
  C --> UC2
  C --> UC3
  UC1 -.-> UC4
  UC4 -.-> UC5
```

---

## UC1 — Create transfer

| Field | Detail |
| --- | --- |
| **Actor** | API client |
| **Precondition** | `Idempotency-Key` header present; valid body |
| **Trigger** | `POST /transfers` |
| **Main flow** | 1. Validate key and DTO<br/>2. Confirm key does not exist<br/>3. Persist transfer as `accepted`<br/>4. Enqueue settlement job<br/>5. Respond with `id` and status `accepted` |
| **Postcondition** | Row in Postgres + job on the queue |
| **Alternatives** | Missing key → 400; invalid payload → 400 |

---

## UC2 — Get transfer

| Field | Detail |
| --- | --- |
| **Actor** | API client |
| **Precondition** | Know the transfer `id` |
| **Trigger** | `GET /transfers/:id` |
| **Main flow** | 1. Look up by id<br/>2. Return current status (`accepted` / `processing` / `settled` / `failed`) |
| **Postcondition** | Read with no side effects |
| **Alternatives** | Unknown id → 404 |

---

## UC3 — Idempotent retry (same key)

| Field | Detail |
| --- | --- |
| **Actor** | API client (retry / timeout / double submit) |
| **Precondition** | A transfer already exists for that `Idempotency-Key` |
| **Trigger** | Second `POST /transfers` with the same key |
| **Main flow** | 1. Detect existing key (lookup or UNIQUE race + retry read)<br/>2. **Do not** create another transfer<br/>3. **Do not** enqueue another settlement job<br/>4. Return the same `id` and body |
| **Postcondition** | One row; one expected settlement |
| **Test criterion** | Same key twice → same `id` and body |

---

## UC4 — Settle transfer (worker)

| Field | Detail |
| --- | --- |
| **Actor** | System (`SettlementProcessor`) |
| **Precondition** | Job on queue; transfer in `accepted` or `processing` |
| **Trigger** | BullMQ consumes the settle job |
| **Main flow** | 1. Check status (avoid double settlement)<br/>2. Move to `processing`<br/>3. Call mock rail<br/>4. If OK → `settled` |
| **Postcondition** | Transfer in `settled` |
| **Alternatives** | Already `settled`/`failed` → no-op |

---

## UC5 — Transient vs definitive failure

| Field | Detail |
| --- | --- |
| **Actor** | System (worker + BullMQ) |
| **Precondition** | Transfer being settled; mock rail fails |
| **Trigger** | Non-OK rail result |
| **Main flow (transient)** | 1. Classify error as transient<br/>2. Fail the job for BullMQ retry<br/>3. If attempts remain → retry<br/>4. If exhausted → `failed` |
| **Alternate flow (definitive)** | Mark `failed` with no further retries |
| **Postcondition** | Terminal state `settled` or `failed`; no double charge |
| **Test criterion** | Two workers / double job → a single settlement |

---

## Out of scope (not lab use cases)

- Next.js UI, OAuth, Kafka, Solidity, mainnet
- Marketplace, multi-tenant, generic framework
- Production brokerage or money-movement
