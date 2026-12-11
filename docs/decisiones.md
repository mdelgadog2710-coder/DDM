# Registro de decisiones · Librería Guindalera

Decisiones del autor del proyecto, tomadas en la fase 0 (modelo en papel).
Cada decisión lleva su motivo, para poder defenderla en el vídeo y en el README.
Las que se han corregido tras la revisión de Claude lo indican.

## 1. Qué es un cliente

- Un cliente es **una persona: el lector que paga**.
- Los **regalos** no crean un cliente nuevo; el destinatario no entra en el CRM
  (es un desconocido del que no tenemos permiso para nada).
- Consecuencia aceptada: los regalos contaminan los gustos del lector.

## 2. Fuentes

| Fuente | Qué trae | Identificador propio | Lleva email |
|---|---|---|---|
| Web: altas (cuentas y boletín) | email, nombre, teléfono (a veces), fecha de alta, acepta boletín | nº de cuenta | Sí |
| Web: pedidos | nº de pedido, email, fecha, libro, importe, ¿regalo? | nº de pedido | Sí |
| Caja (TPV) | nº de ticket, nº de tarjeta de lector, teléfono del titular, fecha, libro, importe | nº de ticket / nº de tarjeta | **No** |
| Inscripciones a eventos | nombre, teléfono, email (opcional), evento, ¿asistió?, acepta avisos | nº de inscripción | A veces |

- La fuente web se **amplía con altas sin pedido** para que exista la etapa
  "Potencial" (decisión del autor).
- **Tickets sin tarjeta de lector**: no se pueden atribuir a nadie, así que **no
  entran en el CRM**, pero **se cuentan y se muestran** como "ventas anónimas".
  - Corrección: pagar con tarjeta bancaria no identifica al cliente; solo la
    tarjeta de lector lo hace. El volumen anónimo no es "una cifra reducida":
    hay que medirlo.
  - Acción de negocio asociada: animar a identificarse como socio (tarjeta de
    lector o alta en la web) antes de pagar. Esa cifra mide si funciona.
- Eventos: el teléfono es obligatorio y el email opcional. Suposición del autor
  (no verificada): la gente da antes el email que el teléfono porque lo siente
  menos personal.

## 3. Consentimiento

- **Tabla de consentimientos**, una fila por persona, canal, origen y fecha. No
  se usa una sola casilla de sí/no.
- Si alguien da permiso por email y por SMS, **se usa primero el email**, que se
  percibe como menos intrusivo.
- Tener un dato de contacto no da permiso para usarlo: sin consentimiento para
  ese canal, el canal no se usa.
- Ninguna persona sin consentimiento entra en ninguna audiencia, por ninguna vía
  de la interfaz (requisito del enunciado).

## 4. Etapas (calculadas a partir de los datos, nunca escritas a mano)

| Etapa | Regla |
|---|---|
| Potencial | Ninguna compra |
| Nuevo | 1 compra, hace menos de 5 meses |
| Desactivado | 1 compra, hace 5 meses o más |
| Ocasional | Más de 1 compra, sin llegar a habitual |
| Habitual | 3 o más compras en los últimos 6 meses |
| Dormido | Fue habitual y lleva 9 meses o más sin comprar |

- "Desactivado" y "Dormido" son problemas distintos: el primero nunca llegó a
  engancharse, el segundo se enganchó y se fue. Requieren acciones distintas.
- "Ocasional" se añadió tras la revisión: sin ella, alguien con 2 compras en 8
  meses no cabía en ninguna etapa.
- "Fue habitual" se calcula como **3 o más compras en total, en cualquier
  momento** (decisión del autor; es la opción más simple). Consecuencia que hay
  que poder explicar: quien compró 3 libros repartidos en varios años y lleva 9
  meses sin comprar aparece como Dormido aunque nunca compró con frecuencia.

## 5. Regla de identidad: casos difíciles

| Caso | Decisión | Motivo |
|---|---|---|
| Una pareja comparte la tarjeta de lector | Una persona: el titular | Así se anima al otro a hacerse su propia tarjeta. Consecuencia aceptada: sus compras se atribuyen al titular. |
| Mismo teléfono con dos emails | Misma persona, **se fusiona y se marca para revisar** | Puede querer comunicaciones distintas en cada email, así que **se guardan los dos**. Riesgo: un teléfono compartido (madre e hija). |
| Mismo nombre, sin email ni teléfono en común | **No se fusiona**; va a la cola de revisión | No hay certeza. Es mejor tener dos fichas de una persona que una ficha con dos personas mezcladas. |

## 6. Activación

| Elección | Papel |
|---|---|
| Potencial con permiso que nunca ha comprado | Segmento 1 |
| ~~Solo compra en tienda y no tenemos su email~~ | Era el segmento 2. **Sustituido el 11 dic 2026** (ver §8): solo 12 de 134 personas tenían permiso. Queda como proceso en caja y como segmento guardado para seguir su evolución. |
| Con permiso y sin actividad en 9 meses | **Segmento 2** desde el 11 dic 2026 (decisión del autor, opción B): reactivación con final definido. 88 personas. |
| Sale el siguiente tomo de su saga | Disparador de journey. Exige un catálogo con la saga y el número de tomo de cada libro. |

## 7. Respuestas a las preguntas abiertas del boceto

| Pregunta | Decisión |
|---|---|
| Varios teléfonos | Se guardan todos (tabla de teléfonos) y todos reciben lo mismo. |
| Consentimiento por canal o por dirección | Por canal (email / SMS). |
| Cómo se sabe que alguien "fue habitual" | 3 o más compras en total (ver la sección 4). |
| Tickets anónimos | Se quedan en la fuente de caja, sin enlace; solo se cuentan. |
| ¿Cuenta inscribirse a un evento? | Solo cuenta la **asistencia**. |

**Contradicción detectada en la revisión y resuelta por el autor:** al principio
se propuso que quien quisiera comunicaciones distintas se hiciera **dos
cuentas**. Con la regla de identidad (pasada 3: mismo teléfono con emails
distintos → se fusiona), esas dos cuentas acaban en una sola persona, así que no
servía. **Regla final:** una persona es una ficha; todos sus emails y teléfonos
reciben lo mismo; quien quiera menos comunicaciones retira el permiso de un
canal (email o SMS).

**Asistencia a eventos (interpretación confirmada):** aparece en la ficha y
cuenta como actividad (no se considera inactivo a quien solo va a eventos),
pero **las etapas dependen solo de las compras**: quien va a eventos y nunca
compra sigue en "Potencial".

## Origen del modelo

El boceto (`docs/modelo-boceto.md`) lo dibujó Claude a partir de las decisiones
del autor; el autor lo revisó y decidió usarlo como base en lugar de redibujarlo
a mano. Hay que declararlo en el registro de IA.

## Pendiente

- Reescribir el párrafo de decisión (`docs/decision.md`) con palabras propias.
- Confirmar en Google Maps que no existe una "Librería Guindalera" real.
- Verificar en el BOE el límite de descuento de la ley del precio fijo del libro.
- Guion del vídeo: al final, con todo lo demás terminado.

---

## 8. Hallazgos durante la construcción (11 dic 2026)

Material para el log de IA, el plan de activación y el README. Cada punto dice **qué lo detectó**.

**Errores de Claude detectados por las pruebas o por la revisión**
- Las horas de los eventos ("2024-03-18 19:00") se guardaban como UTC, no como hora de Madrid (1–2 h de error). Detectado al preparar la carga; corregido en `csv-a-sql.mjs` y en el cargador, con prueba (`las horas de los eventos se guardan como hora de Madrid`).
- La prueba del grupo de control falló: suponía que entraría bastante gente en el disparador y entran 3 personas. No era un fallo de código sino de supuesto: se cambió la prueba para medir el reparto (~10 %) sobre todas las personas y sagas.
- El código de ficha "LG-00220" se confundía con el nº de tarjeta de socio "LG-100045". Detectado mirando la captura de la ficha. Ahora el código del CRM es "CRM-00220".
- El panel decía que cada venta anónima "es una persona que no conocemos": falso, puede ser un socio que no enseñó la tarjeta. Corregido.
- Los pedidos web mostraban "00:00" porque la fuente solo trae el día. Ahora se muestra solo la fecha.

**Decisiones técnicas**
- Carga de datos: sin clave secreta (el usuario no quiso darla). La base descarga los CSV inventados desde `/datos/*.csv` de la propia web con la extensión `http`, que se instala solo para la carga y se quita al final (`supabase/seed/cargar_desde_web.sql`). Prueba: `tests/carga-web.test.mjs` (mismas filas que el seed, y repetirla no duplica).
- Comprobación independiente: `npm run verificar-supabase` compara Supabase con la base de pruebas local usando solo la clave pública, y comprueba que esa clave no puede escribir ni lanzar `resolver()` (HTTP 401). Resultado: todo coincide.
- Los números de ficha en Supabase empiezan en 8: la prueba de etapas de la migración 0001 consumió 1–7 aunque se deshizo (las secuencias no retroceden). No afecta a nada; por eso las pruebas comparan recuentos, no números.
- La traducción de segmento (JSON) a consulta está en la base (`audiencia(def)`, migración 0007), no en la web: el permiso se filtra "en el fondo de la consulta", como pide la guía, y no hay forma de saltárselo desde la web.
- Índices: el asesor de rendimiento de Supabase sugiere 11 índices en claves ajenas (nivel INFO). `v_lector` completa tarda 54 ms; con 600 fichas no aportan nada. Decisión consciente: no añadirlos ahora.
- Desviación de la guía: normalización y resolución en SQL (dentro de la base), no en TypeScript. Motivo: se ejecutan donde están los datos, de forma incremental e idempotente, y la clave pública no puede escribir.

**Hallazgos de negocio (para decidir con el usuario)**
- **Segmento 2 choca con el permiso.** 134 personas solo compran en tienda y no tenemos su email, pero solo **12** tienen algún permiso (SMS). Las otras 122 no pueden estar en ninguna audiencia exportable: con ellas solo se puede hablar en caja. El segmento guardado es el de 12 (invitación por SMS a darse de alta con email); lo de caja es un proceso, no una audiencia.
- **El disparador de saga es pequeño.** Crónicas del Relojero 5 (15 dic): 17 compraron el tomo 4 → 10 sin permiso, 4 con ficha por revisar → entran 3. Un grupo de control de un solo lanzamiento no demuestra nada: hay que medir sumando todos los lanzamientos del año. Revisar las 4 fichas marcadas antes del 15 de diciembre ampliaría la audiencia.
- **El 56 % de los tickets de caja (525 de 937) son anónimos.** Es el mayor agujero de datos del negocio; refuerza la acción "identificarse como socio antes de pagar".
- Solo el 40,6 % de las personas (241 de 594) tiene permiso de contacto: es el techo real de cualquier campaña.

**Resuelto el 11 dic 2026:** el autor eligió sustituir el segmento 2 por «con permiso y sin actividad en 9 meses» (88 personas) y confirmó en Google Maps que «Librería Guindalera» no existe. Escritos: `README.md`, `docs/modelo-datos.md`, `docs/plan-activacion.md` y el borrador de `docs/log-ia.md`.

**Pendiente**
- El autor: revisar el log de IA y escribir su apartado 4.
- gitleaks sobre el historial antes de hacer público el repositorio; probar la URL en una ventana privada del móvil del usuario.
- El usuario: reescribir `docs/decision.md` con sus palabras, verificar la ley del precio fijo del libro en el BOE antes de mencionarla.
