# Casos de uso — nest-settlement-lab

> Versión EN: [`use-cases.en.md`](use-cases.en.md)

## Diagrama de actores

```mermaid
flowchart LR
  Client[Cliente API]
  System[(nest-settlement-lab)]
  Redis[(BullMQ / Redis)]
  PG[(Postgres)]

  Client -->|UC1, UC2, UC3| System
  System --> PG
  System --> Redis
```

```mermaid
flowchart TB
  subgraph actores
    C[Cliente]
  end

  subgraph sistema["Sistema: settlement lab"]
    UC1((UC1 Crear transfer))
    UC2((UC2 Consultar transfer))
    UC3((UC3 Reintento idempotente))
    UC4((UC4 Liquidar transfer))
    UC5((UC5 Fallar y reintentar))
  end

  C --> UC1
  C --> UC2
  C --> UC3
  UC1 -.-> UC4
  UC4 -.-> UC5
```

---

## UC1 — Crear transfer

| Campo | Detalle |
| --- | --- |
| **Actor** | Cliente API |
| **Precondición** | Header `Idempotency-Key` presente; body válido |
| **Trigger** | `POST /transfers` |
| **Flujo principal** | 1. Validar key y DTO<br/>2. Confirmar que la key no existe<br/>3. Persistir transfer en `accepted`<br/>4. Encolar job de liquidación<br/>5. Responder con `id` y status `accepted` |
| **Postcondición** | Fila en Postgres + job en cola |
| **Alternativas** | Key ausente → 400; payload inválido → 400 |

---

## UC2 — Consultar transfer

| Campo | Detalle |
| --- | --- |
| **Actor** | Cliente API |
| **Precondición** | Conocer `id` del transfer |
| **Trigger** | `GET /transfers/:id` |
| **Flujo principal** | 1. Buscar por id<br/>2. Devolver status actual (`accepted` / `processing` / `settled` / `failed`) |
| **Postcondición** | Lectura sin efectos laterales |
| **Alternativas** | Id inexistente → 404 |

---

## UC3 — Reintento idempotente (misma key)

| Campo | Detalle |
| --- | --- |
| **Actor** | Cliente API (retry / timeout / doble submit) |
| **Precondición** | Ya existe un transfer con esa `Idempotency-Key` |
| **Trigger** | Segundo `POST /transfers` con la misma key |
| **Flujo principal** | 1. Detectar key existente (lookup o UNIQUE race + retry read)<br/>2. **No** crear otro transfer<br/>3. **No** encolar otro job de liquidación<br/>4. Devolver el mismo `id` y cuerpo |
| **Postcondición** | Una sola fila; una sola liquidación esperada |
| **Criterio de test** | Misma key dos veces → mismo `id` y body |

---

## UC4 — Liquidar transfer (worker)

| Campo | Detalle |
| --- | --- |
| **Actor** | Sistema (SettlementProcessor) |
| **Precondición** | Job en cola; transfer en `accepted` o `processing` |
| **Trigger** | Consumo BullMQ del job settle |
| **Flujo principal** | 1. Verificar estado (evitar doble liquidación)<br/>2. Pasar a `processing`<br/>3. Invocar mock rail<br/>4. Si OK → `settled` |
| **Postcondición** | Transfer en `settled` |
| **Alternativas** | Ya `settled`/`failed` → no-op |

---

## UC5 — Fallo transient vs definitivo

| Campo | Detalle |
| --- | --- |
| **Actor** | Sistema (worker + BullMQ) |
| **Precondición** | Transfer en liquidación; mock rail falla |
| **Trigger** | Resultado no OK del rail |
| **Flujo principal (transient)** | 1. Clasificar error como transient<br/>2. Fallar el job para reintento BullMQ<br/>3. Si quedan intentos → reintentar<br/>4. Si se agotan → `failed` |
| **Flujo alternativo (definitive)** | Marcar `failed` sin más reintentos |
| **Postcondición** | Estado terminal `settled` o `failed`; sin doble cargo |
| **Criterio de test** | Dos workers / doble job → una sola liquidación |

---

## Fuera de alcance (no son casos de uso del lab)

- UI Next.js, OAuth, Kafka, Solidity, mainnet
- Marketplace, multi-tenant, framework genérico
- Brokerage o money-movement de producción
