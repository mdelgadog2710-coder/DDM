# Informe de resolución de identidad

Generado por `scripts/informe-resolucion.mjs` sobre los datos de `data/`
(semilla 2027, fecha de referencia 2026-12-01).

## Lo que hace la regla (salida de `resolver()`)

De **3036** filas identificables de las cuatro fuentes:

| Pasada | Regla | Filas |
|---|---|---|
| 1 | Mismo email | 1533 |
| 2 | Misma tarjeta o mismo teléfono | 852 |
| 3 | Mismo teléfono, email distinto (se une y se marca) | 13 |
| 4 | Solo coincide el nombre (NO se une; a la cola) | 58 |
| 5 | Nada coincide (ficha nueva) | 564 |
| — | Sin email, teléfono ni tarjeta válidos (sin resolver) | 16 |

Además, **28** fusiones de fichas que ya existían (todas marcadas para revisar):

- la fila trae el email de una ficha y el teléfono de otra: 28

Resultado: **594** fichas de lector a partir de 3036 filas.

## Comparado con la verdad

| Medida | Valor |
|---|---|
| Personas reales visibles en las fuentes | 491 |
| Fichas creadas | 594 |
| Personas en una sola ficha | 381 (77.6 %) |
| Personas partidas en varias fichas (sin ningún dato en común que las una) | 110 |
| Fichas que mezclan a dos personas distintas | 7 |
| Parejas en la cola de revisión | 60 |
| ...de ellas, la misma persona de verdad | 53 |
| ...de ellas, personas distintas (homónimos) | 7 |

Lectura:
- Las fichas mezcladas son las trampas de teléfono y email compartidos.
  Las de teléfono quedan marcadas; las de email no se pueden detectar con esta regla.
- De las 110 personas partidas, **80** tienen la parte de tienda
  (tarjeta) y la parte web (email) en fichas distintas: nunca dieron el mismo
  teléfono en los dos sitios. **No es un fallo de la regla, es falta de datos**:
  nada permite unirlas sin adivinar. La cola de revisión recoge las que
  coinciden en nombre. Acción de negocio: pedir el móvil en el alta web.

Cómo quedan partidas (cada lado de ‖ es una ficha distinta):

| Fichas | Personas |
|---|---|
| caja  ‖  pedidos web | 39 |
| alta web + pedidos web  ‖  caja | 23 |
| eventos  ‖  pedidos web | 14 |
| alta web  ‖  caja | 8 |
| caja  ‖  eventos | 8 |
| alta web + pedidos web  ‖  eventos | 7 |
| caja + eventos  ‖  pedidos web | 5 |
| alta web + pedidos web  ‖  caja + eventos | 4 |
| alta web  ‖  pedidos web | 1 |
| alta web + caja  ‖  pedidos web | 1 |

## Etapas (de 594 fichas activas)

| Etapa | Fichas |
|---|---|
| desactivado | 162 |
| ocasional | 157 |
| potencial | 129 |
| habitual | 59 |
| dormido | 54 |
| nuevo | 33 |
