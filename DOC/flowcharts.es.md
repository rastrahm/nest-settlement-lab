# Flujograma — nest-settlement-lab

> Versión EN: [`flowcharts.en.md`](flowcharts.en.md)

Decisiones detalladas: creación idempotente y liquidación con reintentos.

## 1. POST /transfers (idempotencia)

```mermaid
flowchart TD
  A([Inicio: POST /transfers]) --> B{¿Header<br/>Idempotency-Key?}
  B -->|No| B1[400 Bad Request]
  B1 --> Z([Fin])
  B -->|Sí| C[Buscar transfer por key]
  C --> D{¿Existe?}
  D -->|Sí| E[Devolver mismo id / status / body]
  E --> Z
  D -->|No| F[Persistir transfer status=accepted]
  F --> G{¿Conflicto UNIQUE<br/>carrera?}
  G -->|Sí| H[Retry read por key]
  H --> E
  G -->|No| I[Encolar job settle]
  I --> J[Responder 201 accepted]
  J --> Z
```

## 2. Worker de liquidación

```mermaid
flowchart TD
  A([Inicio: job settle]) --> B[Cargar transfer por id]
  B --> C{¿Estado actual?}
  C -->|settled / failed| D[No-op: ya liquidado]
  D --> Z([Fin job OK])
  C -->|accepted / processing| E[Marcar processing]
  E --> F[Invocar MockRailService]
  F --> G{¿Resultado rail?}
  G -->|OK| H[status = settled]
  H --> Z
  G -->|Fallo transient| I{¿Quedan intentos<br/>BullMQ?}
  I -->|Sí| J[Rethrow / fail job<br/>para retry]
  J --> R([Fin job FAIL → retry])
  I -->|No| K[status = failed]
  K --> Z
  G -->|Fallo definitivo| K
```

## 3. GET /transfers/:id

```mermaid
flowchart TD
  A([Inicio: GET /transfers/:id]) --> B[Buscar por id]
  B --> C{¿Existe?}
  C -->|No| D[404 Not Found]
  C -->|Sí| E[200 + body del transfer]
  D --> Z([Fin])
  E --> Z
```

## Notas operativas

- Intentos BullMQ **limitados**; transient reintenta, definitive cierra en `failed`.
- Doble job / dos workers: el check de estado evita doble liquidación.
- Rail mockeado: sin APIs bancarias reales.
