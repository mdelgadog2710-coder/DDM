# Modelo de datos · Librería Guindalera

> Sustituye a `docs/modelo-boceto.md` (el boceto de partida, hecho por Claude). Cifras de
> la base real en Supabase, fecha de referencia 1 dic 2026.

```mermaid
erDiagram
    LECTOR ||--o{ LECTOR_EMAIL : "1 a N"
    LECTOR ||--o{ LECTOR_TELEFONO : "1 a N"
    LECTOR ||--o{ LECTOR_TARJETA : "1 a N"
    LECTOR ||--o{ CONSENTIMIENTO : "1 a N"
    LECTOR ||--o{ INTERACCION : "1 a N"
    LECTOR ||--o{ ENLACE_FUENTE : "1 a N"
    LECTOR |o--o{ LECTOR : "merged_into"
    LECTOR ||--o{ FUSION : "absorbido / superviviente"
    LECTOR ||--o{ COLA_REVISION : "pareja dudosa"
    INTERACCION }o--o| LIBRO : "isbn"
    INTERACCION }o--o| EVENTO : "evento_id"
    ENLACE_FUENTE }o--|| FILA_DE_ORIGEN : "fuente + fila_origen_id"

    LECTOR {
        bigint lector_id PK "lo crea el CRM; nunca un dato de fuente"
        text nombre
        text nombre_norm "solo para comparar"
        bigint merged_into FK "NULL = ficha viva"
    }
    LECTOR_EMAIL { text email_norm PK "un email es de una sola ficha"
        bigint lector_id FK }
    LECTOR_TELEFONO { text telefono_norm PK "formato +34XXXXXXXXX"
        bigint lector_id FK }
    LECTOR_TARJETA { text num_tarjeta PK
        bigint lector_id FK }
    CONSENTIMIENTO { bigint consentimiento_id PK
        bigint lector_id FK
        text canal "email | sms"
        text estado "otorgado | retirado"
        date fecha "manda la más reciente" }
    INTERACCION { bigint interaccion_id PK
        bigint lector_id FK
        text tipo "alta_web | compra_web | compra_tienda | asistencia_evento"
        text transaccion_id "pedido o ticket: 1 compra"
        numeric importe_eur
        text fuente
        text fila_origen_id }
    ENLACE_FUENTE { bigint enlace_id PK
        bigint lector_id FK
        text fuente
        text fila_origen_id "única por fuente"
        smallint pasada "1 a 5"
        boolean revisar }
    FILA_DE_ORIGEN { text src_web_alta "263 filas"
        text src_web_pedido "1.537"
        text src_tpv_ticket "1.881"
        text src_evento_inscripcion "408" }
```

Además: `libro` (110, con saga y nº de tomo), `evento` (28), `segmento` (definición en JSON,
no filas), `ajustes` (la fecha de referencia) y `fusion` / `cola_revision` (registro de cada
decisión de identidad).

## Entidades y claves

- **Lector** es la persona. Su `lector_id` lo genera la base y **es el identificador del CRM**
  (se muestra como `CRM-00220`). No es un email, ni un teléfono, ni una tarjeta: esos datos
  cambian, el identificador no. Hay 622 fichas, de las que **594 están vivas** y 28 fueron
  absorbidas por otra.
- **Email, teléfono y tarjeta** van en tablas aparte (1 lector → N), porque una persona puede
  tener varios. Cada valor normalizado es clave primaria: **un mismo email no puede estar en
  dos fichas**, lo garantiza la base. 431 emails, 348 móviles, 184 tarjetas.
- **Las fuentes** se guardan tal como llegan, todo como texto, sin limpiar (`src_*`). La
  limpieza ocurre al pasar a la ficha, con funciones que devuelven vacío antes que adivinar.
- **Enlace_fuente** une cada fila de origen con su lector: 3.020 filas, cada una con la regla
  (pasada) que la unió. Es lo que permite ver en cada ficha de dónde viene cada dato.
- **Consentimiento** es un historial por persona y canal; el vigente es el más reciente. Solo
  cuenta un «sí» explícito.
- **Interacción** es todo lo que pasa: 2.931. Una compra es un pedido o un ticket, no cada libro.
- **Unir no borra.** La ficha absorbida sigue existiendo con `merged_into` apuntando a la
  superviviente; todo lo suyo sigue colgando de ella. Las vistas lo agrupan por la ficha
  superviviente (`v_raiz`). Deshacer una unión es volver a poner `merged_into` a vacío.
- **Lo calculado no se guarda:** etapa, compras, días sin actividad o canal de contacto se
  calculan en la vista `v_lector`. Nadie los escribe a mano, así que no pueden desfasarse.

## La regla de identidad: cinco pasadas

Cada fila se compara con las fichas existentes, en orden cronológico; la primera regla que se
cumple decide. Base: 3.036 filas identificables (las ventas de caja sin tarjeta son anónimas y
no entran).

| Pasada | Qué coincide | Confianza | Qué se hace | Filas |
|---|---|---|---|---:|
| 1 | Mismo email | Alta | Se une | 1.533 |
| 2 | Misma tarjeta o mismo móvil | Alta | Se une | 852 |
| 3 | Mismo móvil con otro email, o la fila une dos fichas | Media | Se une **y se marca para revisar** | 13 |
| 4 | Solo el nombre | Baja | **No se une**: ficha nueva y a la cola de revisión | 58 |
| 5 | Nada | — | Ficha nueva | 564 |
| — | Sin email, móvil ni tarjeta válidos | — | No se puede atribuir | 16 |

Además, 28 filas unieron dos fichas que ya existían (fusiones) y la cola de revisión tiene 60
parejas.

**Qué se negó a unir y por qué:** dos personas con el mismo nombre y ningún dato en común.
Preferimos dos fichas de la misma persona (se arregla uniéndolas) a una ficha con dos personas
(mezcla compras y permisos, y un mensaje personalizado revelaría a una lo que compró la otra).

**Cómo sabemos que la regla funciona:** los datos son inventados por un generador que guarda
la verdad (`data/verdad.json`: quién es quién de verdad). Las pruebas automáticas comparan el
resultado con esa verdad: de 491 personas visibles, 381 (77,6 %) quedan en una sola ficha; las
que quedan partidas, sobre todo entre tienda y web, lo están porque no comparten ningún dato,
no por un error de la regla; y 7 fichas mezclan a dos personas, todas ellas casos preparados
a propósito. Las 4 de **móvil familiar compartido** quedan marcadas para revisar. Las 3 de
**email compartido** (una pareja que usa la misma cuenta) **no se pueden detectar** con esta
regla: el email coincide y se unen sin aviso. Es el límite conocido de la regla, y la razón de
que la pasada 1 no sea infalible aunque sea «alta».
