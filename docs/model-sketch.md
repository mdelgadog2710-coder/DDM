# Data model sketch · Librería Guindalera

> **Historical.** The final model is in [data-model.md](data-model.md). This sketch is kept to show
> how it changed (e.g. the member card and merges were added later).

> **STARTING SKETCH, made by Claude from `docs/decisions.md`.**
> It is not the final model. The guide asks you to draw the model yourself and have the AI
> critique it: use it as a starting point, redraw it by hand and change whatever does not
> convince you. The open questions are at the end.

## Diagram

```mermaid
erDiagram
    LECTOR ||--o{ LECTOR_EMAIL : "has"
    LECTOR ||--o{ LECTOR_TELEFONO : "has"
    LECTOR ||--o{ CONSENTIMIENTO : "gives"
    LECTOR ||--o{ INTERACCION : "makes"
    LECTOR ||--o{ ENLACE_FUENTE : "resolves"
    LECTOR |o--o| LECTOR : "merged into (merged_into)"

    ENLACE_FUENTE }o--|| SRC_WEB_ALTA : "row of"
    ENLACE_FUENTE }o--|| SRC_WEB_PEDIDO : "row of"
    ENLACE_FUENTE }o--|| SRC_TPV_TICKET : "row of"
    ENLACE_FUENTE }o--|| SRC_EVENTO_INSCRIPCION : "row of"

    INTERACCION }o--o| LIBRO : "about"
    INTERACCION }o--o| EVENTO : "at"
    SRC_EVENTO_INSCRIPCION }o--|| EVENTO : "for"

    LECTOR {
        bigint lector_id PK "created by the CRM, never changes"
        text nombre
        text codigo_postal
        bigint merged_into FK "if merged, points to the survivor"
        timestamptz creado
    }
    LECTOR_EMAIL {
        text email_norm PK
        bigint lector_id FK
        boolean principal
    }
    LECTOR_TELEFONO {
        text telefono_norm PK
        bigint lector_id FK
        boolean principal
    }
    CONSENTIMIENTO {
        bigint consentimiento_id PK
        bigint lector_id FK
        text canal "email | sms"
        text estado "granted | withdrawn"
        text origen "web | event | shop"
        date fecha
    }
    INTERACCION {
        bigint interaccion_id PK
        bigint lector_id FK
        timestamptz fecha
        text tipo "alta | compra_web | compra_tienda | inscripcion | asistencia"
        text isbn FK
        bigint evento_id FK
        numeric importe_eur
        text fuente
        text fila_origen_id "to trace where it came from"
    }
    ENLACE_FUENTE {
        bigint enlace_id PK
        bigint lector_id FK
        text fuente
        text fila_origen_id
        int pasada "1 to 5: which rule decided"
        numeric puntuacion
        boolean revisar
    }
    SRC_WEB_ALTA {
        text cuenta_id PK
        text email
        text nombre
        text telefono
        text fecha_alta
        text acepta_boletin
    }
    SRC_WEB_PEDIDO {
        text linea_id PK
        text pedido_id
        text email
        text fecha
        text isbn
        text importe
        text es_regalo
    }
    SRC_TPV_TICKET {
        text linea_id PK
        text ticket_id
        text num_tarjeta "empty = anonymous sale"
        text telefono_titular
        text fecha
        text isbn
        text importe
    }
    SRC_EVENTO_INSCRIPCION {
        text inscripcion_id PK
        text evento_id
        text nombre
        text telefono
        text email "optional"
        text asistio
        text acepta_avisos
    }
    LIBRO {
        text isbn PK
        text titulo
        text autor
        text genero
        text saga "empty if not part of a series"
        int tomo
        date fecha_publicacion
    }
    EVENTO {
        bigint evento_id PK
        text tipo "talk | signing | club"
        text autor
        timestamptz fecha
    }
```

Also, two tables that do not join the ones above:

- **COLA_REVISION** (review queue): pairs of rows that pass 4 (same name, no details in common)
  **does not merge** and leaves for a person to review.
- **SEGMENTO** (segment): name and **JSON definition**. The rule is stored, not the list.

And a **view** (not a table) that calculates the derived values every time it is queried: recency,
frequency, total spend, stage and preferred channel. That way nothing derived is written by hand.

## How it reads, said out loud

- A reader has many interactions; each interaction belongs to one reader only.
- A reader can have several emails (decision 5: the same phone with two emails).
- The source tables (`SRC_*`) **never point directly at a reader**: they are joined only through
  `ENLACE_FUENTE` (source link), which stores which rule made the decision.
- Source data is stored **exactly as it arrived** (which is why everything is text); cleaning
  happens when moving to `LECTOR`.
- A source row that matches nobody creates its own reader, and is counted.

## Resolved questions (author's answers)

1. **Several phones:** a person can have several; all receive the same. Table `LECTOR_TELEFONO`,
   like the email one.
2. **Consent:** per channel (email / SMS), not per specific address.
3. **"Was regular" (for Dormant):** 3 or more purchases in total, at any time.
4. **Anonymous receipts:** they stay in `SRC_TPV_TICKET` unlinked and are only counted.
5. **Events:** only **attendance** counts, not registration.

See `docs/decisions.md` for the consequences of each.
