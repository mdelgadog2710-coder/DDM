# Boceto del modelo de datos · Librería Guindalera

> **Histórico.** El modelo final está en [modelo-datos.md](modelo-datos.md). Este boceto se
> conserva para ver cómo cambió (p. ej. la tarjeta de socio y las fusiones se añadieron después).

> **BOCETO DE PARTIDA, hecho por Claude a partir de `docs/decisiones.md`.**
> No es el modelo final. La guía pide que el modelo lo dibujes tú y que la IA lo
> critique: úsalo como punto de partida, redibújalo a mano y cambia lo que no
> te convenza. Las preguntas abiertas están al final.

## Diagrama

```mermaid
erDiagram
    LECTOR ||--o{ LECTOR_EMAIL : "tiene"
    LECTOR ||--o{ LECTOR_TELEFONO : "tiene"
    LECTOR ||--o{ CONSENTIMIENTO : "da"
    LECTOR ||--o{ INTERACCION : "hace"
    LECTOR ||--o{ ENLACE_FUENTE : "resuelve"
    LECTOR |o--o| LECTOR : "fusionado en (merged_into)"

    ENLACE_FUENTE }o--|| SRC_WEB_ALTA : "fila de"
    ENLACE_FUENTE }o--|| SRC_WEB_PEDIDO : "fila de"
    ENLACE_FUENTE }o--|| SRC_TPV_TICKET : "fila de"
    ENLACE_FUENTE }o--|| SRC_EVENTO_INSCRIPCION : "fila de"

    INTERACCION }o--o| LIBRO : "sobre"
    INTERACCION }o--o| EVENTO : "en"
    SRC_EVENTO_INSCRIPCION }o--|| EVENTO : "para"

    LECTOR {
        bigint lector_id PK "lo crea el CRM, nunca cambia"
        text nombre
        text codigo_postal
        bigint merged_into FK "si fue fusionado, apunta al superviviente"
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
        text estado "otorgado | retirado"
        text origen "web | evento | tienda"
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
        text fila_origen_id "para rastrear de donde salio"
    }
    ENLACE_FUENTE {
        bigint enlace_id PK
        bigint lector_id FK
        text fuente
        text fila_origen_id
        int pasada "1 a 5: que regla lo decidio"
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
        text num_tarjeta "vacio = venta anonima"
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
        text email "opcional"
        text asistio
        text acepta_avisos
    }
    LIBRO {
        text isbn PK
        text titulo
        text autor
        text genero
        text saga "vacio si no es de saga"
        int tomo
        date fecha_publicacion
    }
    EVENTO {
        bigint evento_id PK
        text tipo "presentacion | firma | club"
        text autor
        timestamptz fecha
    }
```

Además, dos tablas que no se cruzan con las de arriba:

- **COLA_REVISION**: parejas de filas que la pasada 4 (mismo nombre, sin datos
  en común) **no fusiona** y deja para que las revise una persona.
- **SEGMENTO**: nombre y **definición en JSON**. Se guarda la regla, no la lista.

Y una **vista** (no una tabla) que calcula lo derivado cada vez que se consulta:
recencia, frecuencia, importe total, etapa y canal preferido. Así nada derivado
se escribe a mano.

## Cómo se lee, dicho en voz alta

- Un lector tiene muchas interacciones; cada interacción pertenece a un solo lector.
- Un lector puede tener varios emails (decisión 5: el mismo teléfono con dos emails).
- Las tablas de origen (`SRC_*`) **nunca apuntan directamente a un lector**: se
  unen solo a través de `ENLACE_FUENTE`, que guarda qué regla tomó la decisión.
- Los datos de origen se guardan **tal como llegaron** (por eso todo es texto);
  la limpieza ocurre al pasar a `LECTOR`.
- Una fila de origen que no encaja con nadie crea su propio lector, y se cuenta.

## Preguntas resueltas (respuestas del autor)

1. **Varios teléfonos:** una persona puede tener varios; todos reciben lo mismo.
   Tabla `LECTOR_TELEFONO`, como la de emails.
2. **Consentimiento:** por canal (email / SMS), no por dirección concreta.
3. **"Fue habitual" (para Dormido):** 3 o más compras en total, en cualquier momento.
4. **Tickets anónimos:** se quedan en `SRC_TPV_TICKET` sin enlace y solo se cuentan.
5. **Eventos:** solo cuenta la **asistencia**, no la inscripción.

Ver `docs/decisiones.md` para las consecuencias de cada una.
