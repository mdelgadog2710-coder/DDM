# Defectos inyectados · datos inventados

Generado por `scripts/generar-datos.mjs` con semilla 2027. **Todas las cifras
las cuenta el propio script sobre los archivos que escribe**; no son una
declaración hecha a mano. Fecha de referencia del CRM: 2026-12-01.

## Volumen

| Archivo | Filas |
|---|---|
| web_altas.csv | 263 |
| web_pedidos.csv (líneas) | 1537 |
| tpv_tickets.csv (líneas) | 1881 |
| eventos_inscripciones.csv | 408 |
| libros.csv | 110 |
| eventos.csv | 28 |

- Personas reales en la verdad: **520**; visibles en alguna fuente identificable: **493**.
- Personas que aparecen en **más de una fuente**: **305**.
- Líneas de caja **anónimas** (sin tarjeta de lector): **1053** de 1881
  (602 de clientes de paso, 126 de socios que olvidaron la tarjeta,
  325 de clientes conocidos sin tarjeta).

## Trampas de identidad (por persona)

| Trampa | Personas | Qué debería hacer la regla |
|---|---|---|
| Dos emails, mismo teléfono (misma persona) | 12 | Pasada 3: fusionar y marcar |
| Teléfono familiar compartido (personas distintas) | 8 (4 parejas) | Pasada 3 las fusionará **por error**; quedan marcadas para revisar |
| Email familiar compartido (personas distintas) | 6 (3 parejas) | Pasada 1 las fusionará **por error y sin marca**: límite conocido de la regla |
| Cambio de móvil (misma persona, solo coincide el nombre) | 8 | Pasada 4: no fusionar; cola de revisión |
| Homónimos (personas distintas, mismo nombre) | 10 (5 parejas) | Pasada 4: no fusionar; cola de revisión |

## Defectos de datos (por fila)

| Defecto | Filas |
|---|---|
| Email roto en altas web, con teléfono | 6 |
| Email roto en altas web, sin teléfono (no identificables) | 4 |
| Email roto en pedidos web (no identificables) | 5 |
| Teléfono escrito en el campo nombre (caja) | 8 |
| Teléfono incompleto en inscripciones sin email | 6 |
| Fecha imposible (31/02) en pedidos | 3 |
| Fecha imposible (31/02) en inscripciones | 2 |
| Inscripción duplicada (mismo evento, otro nº) | 10 |

## Defectos de formato (en todas las fuentes, sin recuento exacto)

- Emails con mayúsculas y espacios delante o detrás.
- Teléfonos en seis formatos: `612345678`, `+34 612 345 678`, `612-34-56-78`,
  `0034612345678`, `(+34) 612345678`, `612 34 56 78`.
- Nombres en mayúsculas, sin tildes, en minúsculas, con dobles espacios, con "Mª",
  y en eventos a veces sin segundo apellido.
- Fechas en tres formatos según la fuente: `yyyy-mm-dd` (altas),
  `dd/mm/yyyy` (pedidos, inscripciones), `yyyy-mm-dd hh:mm` (caja).
- Importes con coma decimal en pedidos web y con punto en caja.
