# Phased plan — nest-settlement-lab

Portfolio lab: NestJS + idempotency + queue + retries. Based on `DOC/` and `.cursor/rules/nest-transfers.mdc`.

> **Not production brokerage or money-movement.** Each phase required explicit authorization before implementation.
>
> **Status:** phases 0–7 implemented (lab closed out in documentation).
>
> **Language:** this file is the EN version. ES version: [`phase-plan.es.md`](phase-plan.es.md).

---

## Cross-cutting principles

| Rule | Application |
| --- | --- |
| Strict TDD | Red → green → refactor on each item |
| Authorization | After finishing a phase, stop and request authorization for the next |
| Documentation | TSDoc/JSDoc on public APIs + lab README (honest tone) |
| Scope | UC1–UC5 only; no UI, OAuth, Kafka, multi-tenant, mainnet |
| Language | Code and commit IDs in English; docs as `.en.md` / `.es.md` pairs |

TDD cycle per item: **failing test → minimal implementation → pass → document the public surface**.

---

## Design sources

| Document | Provides |
| --- | --- |
| `use-cases.en.md` / `.es.md` | UC1–UC5 and test criteria |
| `flow-diagram.en.md` / `.es.md` | End-to-end sequence and states |
| `flowcharts.en.md` / `.es.md` | Idempotency and worker decisions |
| `class-diagram.en.md` / `.es.md` | Modules, services, responsibilities |
| `nest-transfers.mdc` | Nest conventions, UNIQUE key, BullMQ |

---

## Phase 0 — Project bootstrap

**Goal:** Nest skeleton + test tooling, no domain yet.

| Field | Detail |
| --- | --- |
| **Deliverable** | Nest app, Jest/e2e, Postgres + Redis (Docker Compose), `.env.example`, lab README |
| **Tests (red first)** | Smoke: bootstrap / health → app starts |
| **Docs** | README: what the lab is, how to start deps, portfolio disclaimer |
| **Done when** | Smoke tests green; Compose documented |
| **Authorization** | `autorizá Fase 0` |

---

## Phase 1 — Transfer domain + persistence (no queue)

**Goal:** entity, status, UNIQUE `idempotency_key`, repository.

| Field | Detail |
| --- | --- |
| **Pieces** | `Transfer`, `TransferStatus`, `TransferRepository`, schema/migration |
| **Tests** | Save `accepted`; `findById`; UNIQUE on key; `findByIdempotencyKey` |
| **Docs** | TSDoc on entity/repo: states and why UNIQUE |
| **Done when** | Repo tests green; no HTTP or BullMQ yet |
| **Authorization** | `autorizá Fase 1` |

---

## Phase 2 — UC1 + UC2 (API without worker)

**Goal:** `POST /transfers` and `GET /transfers/:id` persisting `accepted` without settling yet (queue stub or deferred).

| Field | Detail |
| --- | --- |
| **Pieces** | `TransfersModule`, `TransfersController`, `TransfersService`, `CreateTransferDto` |
| **Tests** | POST + key → 201 `accepted`; missing key → 400; invalid body → 400; GET → 200; unknown id → 404 |
| **Docs** | Required header; service: enqueue **after** persist (still stub) |
| **Done when** | UC1 and UC2 covered by e2e |
| **Authorization** | `autorizá Fase 2` |

---

## Phase 3 — UC3 Idempotency (including races)

**Goal:** same key → same `id`/body; UNIQUE race + retry read.

| Field | Detail |
| --- | --- |
| **Pieces** | Logic in `TransfersService.create` (POST flowchart) |
| **Tests** | Same key twice → same `id` and body; one row; concurrent race → one row |
| **Docs** | TSDoc on `create`: lookup → insert → conflict → retry read |
| **Done when** | UC3 test criteria green |
| **Authorization** | `autorizá Fase 3` |

---

## Phase 4 — QueueModule + enqueue after `accepted`

**Goal:** BullMQ; one job = settle one transfer; enqueue after persist.

| Field | Detail |
| --- | --- |
| **Pieces** | `QueueModule`, `SettlementQueue`, wiring from `TransfersService` |
| **Tests** | New POST → `addSettleJob` once; idempotent retry → does not enqueue again |
| **Docs** | Required order: persist `accepted` → enqueue |
| **Done when** | Job enqueued only on real creation |
| **Authorization** | `autorizá Fase 4` |

---

## Phase 5 — UC4 Settlement (happy path)

**Goal:** `SettlementProcessor` + `MockRailService` → `processing` → `settled`.

| Field | Detail |
| --- | --- |
| **Pieces** | Processor, mock rail OK, status updates |
| **Tests** | Job on `accepted` → `settled`; already `settled`/`failed` → no-op |
| **Docs** | Worker only `accepted\|processing`; mock ≠ real bank API |
| **Done when** | Happy e2e: POST → process → GET `settled` |
| **Authorization** | `autorizá Fase 5` |

---

## Phase 6 — UC5 Retries + anti double settlement

**Goal:** limited BullMQ attempts; transient vs definitive; one settlement under double job/worker.

| Field | Detail |
| --- | --- |
| **Pieces** | `SettlementResult`, attempt policy, status check/lock |
| **Tests** | Transient → retry then OK or `failed` when exhausted; definitive → `failed`; double job/workers → one settlement |
| **Docs** | Transient vs definitive semantics on `MockRailService` |
| **Done when** | Minimum `nest-transfers` suite complete |
| **Authorization** | `autorizá Fase 6` |

---

## Phase 7 — Lab wrap-up

**Goal:** README aligned with DOC; demo checklist; hygiene.

| Field | Detail |
| --- | --- |
| **Deliverable** | README with curls (idempotency + states); link to `DOC/`; clean `.env.example` |
| **Tests** | Full suite green; test commands documented |
| **Out of scope** | Next.js UI, OAuth, Kafka, Solidity, marketplace, multi-tenant |
| **Authorization** | `autorizá Fase 7` |

---

## Phase ↔ use-case map

```text
Phase 0  → infra / tooling
Phase 1  → model + Postgres
Phase 2  → UC1, UC2
Phase 3  → UC3
Phase 4  → bridge to UC4 (enqueue)
Phase 5  → UC4
Phase 6  → UC5
Phase 7  → portfolio documentation
```

---

## Test stack by layer

1. **Unit** — `TransfersService` (idempotency), `SettlementProcessor` (transitions), `MockRailService`
2. **Integration** — `TransferRepository` + UNIQUE in Postgres
3. **E2E** — HTTP + worker with test Redis

### Minimum criteria (`nest-transfers` rule)

- Same `Idempotency-Key` twice → same `id` and body
- Two workers / double job → a single settlement

---

## Target pieces (class diagram)

| Piece | Role |
| --- | --- |
| `TransfersController` | HTTP: validate header/DTO, delegate |
| `TransfersService` | Idempotency, persist `accepted`, enqueue |
| `TransferRepository` | Postgres access + UNIQUE key |
| `SettlementQueue` | Publish BullMQ job |
| `SettlementProcessor` | Worker: `accepted\|processing` → `settled\|failed` |
| `MockRailService` | Simulate rail; transient vs definitive |

States: `accepted → processing → settled | failed`.

---

## How to proceed

1. Authorize one phase per message (`autorizá Fase N`).
2. Implement that phase with TDD.
3. Document touched code.
4. Show done criteria met.
5. Wait for authorization of the next — no “fixing along the way” unauthorized phases.
