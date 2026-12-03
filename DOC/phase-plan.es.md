# Planificación por fases — nest-settlement-lab

Lab de portafolio: NestJS + idempotencia + cola + reintentos. Basado en `DOC/` y en `.cursor/rules/nest-transfers.mdc`.

> **No es brokerage ni money-movement de producción.** Cada fase requiere autorización expresa antes de implementarse.
>
> **Estado:** fases 0–7 implementadas (lab cerrado en documentación).
>
> **Idioma:** este archivo es la versión ES. Versión EN: [`phase-plan.en.md`](phase-plan.en.md).

---

## Principios transversales

| Regla | Aplicación |
| --- | --- |
| TDD estricto | Rojo → verde → refactor en cada ítem |
| Autorización | Al terminar una fase, parar y pedir autorización de la siguiente |
| Documentación | TSDoc/JSDoc en APIs públicas + README de lab (tono honesto) |
| Alcance | Solo UC1–UC5; sin UI, OAuth, Kafka, multi-tenant, mainnet |
| Idioma | Código e IDs de commit en inglés; docs en pares `.es.md` / `.en.md` |

Ciclo TDD por ítem: **test que falle → mínima implementación → pasar → documentar lo público**.

---

## Fuentes de diseño

| Documento | Aporta |
| --- | --- |
| `use-cases.es.md` / `.en.md` | UC1–UC5 y criterios de test |
| `flow-diagram.es.md` / `.en.md` | Secuencia E2E y estados |
| `flowcharts.es.md` / `.en.md` | Decisiones de idempotencia y worker |
| `class-diagram.es.md` / `.en.md` | Módulos, servicios y responsabilidades |
| `nest-transfers.mdc` | Convenciones Nest, UNIQUE key, BullMQ |

---

## Fase 0 — Bootstrap del proyecto

**Objetivo:** esqueleto Nest + tooling de test, sin dominio todavía.

| Campo | Detalle |
| --- | --- |
| **Entrega** | App Nest, Jest/e2e, Postgres + Redis (Docker Compose), `.env.example`, README de lab |
| **Tests (rojo primero)** | Smoke: bootstrap / health → app arranca |
| **Docs** | README: qué es el lab, cómo levantar deps, disclaimer de portafolio |
| **Criterio de done** | Tests smoke verdes; Compose documentado |
| **Autorización** | `autorizá Fase 0` |

---

## Fase 1 — Dominio Transfer + persistencia (sin cola)

**Objetivo:** entidad, status, UNIQUE `idempotency_key`, repositorio.

| Campo | Detalle |
| --- | --- |
| **Piezas** | `Transfer`, `TransferStatus`, `TransferRepository`, schema/migración |
| **Tests** | Guardar `accepted`; `findById`; UNIQUE en key; `findByIdempotencyKey` |
| **Docs** | TSDoc en entidad/repo: estados y por qué UNIQUE |
| **Criterio de done** | Tests de repo verdes; sin HTTP ni BullMQ |
| **Autorización** | `autorizá Fase 1` |

---

## Fase 2 — UC1 + UC2 (API sin worker)

**Objetivo:** `POST /transfers` y `GET /transfers/:id` persistiendo `accepted` sin liquidar aún (cola stub o diferida).

| Campo | Detalle |
| --- | --- |
| **Piezas** | `TransfersModule`, `TransfersController`, `TransfersService`, `CreateTransferDto` |
| **Tests** | POST + key → 201 `accepted`; sin key → 400; body inválido → 400; GET → 200; id inexistente → 404 |
| **Docs** | Header obligatorio; service: encolar **después** de persistir (aún stub) |
| **Criterio de done** | UC1 y UC2 cubiertos por e2e |
| **Autorización** | `autorizá Fase 2` |

---

## Fase 3 — UC3 Idempotencia (carrera incluida)

**Objetivo:** misma key → mismo `id`/body; UNIQUE race + retry read.

| Campo | Detalle |
| --- | --- |
| **Piezas** | Lógica en `TransfersService.create` (flujograma POST) |
| **Tests** | Misma key dos veces → mismo `id` y cuerpo; una sola fila; carrera concurrente → una sola fila |
| **Docs** | TSDoc en `create`: lookup → insert → conflict → retry read |
| **Criterio de done** | Criterio de test UC3 verde |
| **Autorización** | `autorizá Fase 3` |

---

## Fase 4 — QueueModule + encolar tras `accepted`

**Objetivo:** BullMQ; un job = liquidar un transfer; encolar después de persistir.

| Campo | Detalle |
| --- | --- |
| **Piezas** | `QueueModule`, `SettlementQueue`, wiring desde `TransfersService` |
| **Tests** | POST nuevo → `addSettleJob` una vez; reintento idempotente → no encola de nuevo |
| **Docs** | Orden obligatorio: persist `accepted` → enqueue |
| **Criterio de done** | Job encolado solo en creación real |
| **Autorización** | `autorizá Fase 4` |

---

## Fase 5 — UC4 Liquidación (camino feliz)

**Objetivo:** `SettlementProcessor` + `MockRailService` → `processing` → `settled`.

| Campo | Detalle |
| --- | --- |
| **Piezas** | Processor, mock rail OK, updates de status |
| **Tests** | Job sobre `accepted` → `settled`; ya `settled`/`failed` → no-op |
| **Docs** | Worker solo `accepted\|processing`; mock ≠ API bancaria real |
| **Criterio de done** | E2E feliz: POST → procesar → GET `settled` |
| **Autorización** | `autorizá Fase 5` |

---

## Fase 6 — UC5 Reintentos + anti doble liquidación

**Objetivo:** intentos BullMQ limitados; transient vs definitive; una sola liquidación ante doble job/worker.

| Campo | Detalle |
| --- | --- |
| **Piezas** | `SettlementResult`, política de intentos, check/lock de estado |
| **Tests** | Transient → retry luego OK o `failed` al agotar; definitive → `failed`; doble job/workers → una liquidación |
| **Docs** | Semántica transient vs definitive en `MockRailService` |
| **Criterio de done** | Suite mínima de `nest-transfers` completa |
| **Autorización** | `autorizá Fase 6` |

---

## Fase 7 — Cierre de lab

**Objetivo:** README alineado a DOC; checklist de demos; higiene.

| Campo | Detalle |
| --- | --- |
| **Entrega** | README con curls (idempotencia + estados); enlace a `DOC/`; `.env.example` limpio |
| **Tests** | Suite completa verde; comando de test documentado |
| **Fuera de alcance** | UI Next.js, OAuth, Kafka, Solidity, marketplace, multi-tenant |
| **Autorización** | `autorizá Fase 7` |

---

## Mapa fase ↔ caso de uso

```text
Fase 0  → infra / tooling
Fase 1  → modelo + Postgres
Fase 2  → UC1, UC2
Fase 3  → UC3
Fase 4  → puente a UC4 (enqueue)
Fase 5  → UC4
Fase 6  → UC5
Fase 7  → documentación de portafolio
```

---

## Stack de tests por capa

1. **Unit** — `TransfersService` (idempotencia), `SettlementProcessor` (transiciones), `MockRailService`
2. **Integration** — `TransferRepository` + UNIQUE en Postgres
3. **E2E** — HTTP + worker con Redis de test

### Criterios mínimos (regla nest-transfers)

- Misma `Idempotency-Key` dos veces → mismo `id` y cuerpo
- Dos workers / doble job → una sola liquidación

---

## Piezas objetivo (diagrama de clases)

| Pieza | Rol |
| --- | --- |
| `TransfersController` | HTTP: validar header/DTO, delegar |
| `TransfersService` | Idempotencia, persistir `accepted`, encolar |
| `TransferRepository` | Acceso Postgres + UNIQUE key |
| `SettlementQueue` | Publicar job BullMQ |
| `SettlementProcessor` | Worker: `accepted\|processing` → `settled\|failed` |
| `MockRailService` | Simular rail; transient vs definitive |

Estados: `accepted → processing → settled | failed`.

---

## Cómo avanzar

1. Autorizar una sola fase por mensaje (`autorizá Fase N`).
2. Implementar esa fase en TDD.
3. Documentar código tocado.
4. Mostrar criterio de done cumplido.
5. Esperar autorización de la siguiente — sin “arreglar de paso” fases no pedidas.
