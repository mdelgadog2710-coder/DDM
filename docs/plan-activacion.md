# Plan de activación · Librería Guindalera

Dos segmentos que funcionan en el CRM y un disparador especificado. Todas las cifras
son de la fecha de referencia del CRM (1 dic 2026) y se recalculan en vivo en
<https://ddm-six.vercel.app/segmentos>.

**Regla común a todo:** ninguna audiencia puede incluir a quien no ha dado permiso.
No es una casilla de la pantalla: la función de la base de datos que calcula cualquier
segmento (`audiencia`, en `supabase/migrations/0007_segmentos_calidad.sql`) parte siempre
de `v_audiencia_base`, que ya los excluye. Hay una prueba automática que intenta pedir
a quien no tiene permiso y comprueba que sale vacío.

**Qué se exporta:** código del CRM, nombre, canal y la dirección de ese canal. Nada más.
No salen compras, etapa, importe ni el otro dato de contacto: una herramienta de envío no
los necesita y cada campo de más es un dato personal más que puede filtrarse.

---

## Segmento 1 · Potenciales con permiso que nunca han comprado

| | |
|---|---|
| Fila del menú del brief | *Prospect with consent who never bought* → secuencia de conversión |
| Regla | Etapa = Potencial (0 compras), sobre la audiencia con permiso |
| Tamaño hoy | **84** de 129 potenciales (los otros 45 no dieron permiso) |
| Quiénes son | Se dieron de alta en la web o vinieron a un evento, pero no han comprado |
| Acción | Tres mensajes en tres semanas: bienvenida con las recomendaciones de la casa, invitación al próximo club de lectura o presentación, y un recordatorio. El incentivo es la invitación, no un descuento. |
| Fin | Al primer pedido o ticket la persona deja de ser Potencial y sale sola del segmento: no hace falta quitarla a mano. |
| Cómo sabremos si funcionó | % que hace su primera compra en 60 días, grupo que recibe frente a grupo de control (1 de cada 10, fijo por persona). |

## Segmento 2 · Con permiso y sin actividad en 9 meses

| | |
|---|---|
| Fila del menú del brief | *Consented, no interaction in nine months* → reactivación con final definido |
| Regla | Días sin actividad (compra o asistencia a evento) ≥ 270, sobre la audiencia con permiso |
| Tamaño hoy | **88** de 241 personas con permiso |
| Quién NO entra | Quien nunca tuvo actividad (47 personas con permiso que solo se dieron de alta): no hay nada que «reactivar»; ya están en el segmento 1 |
| Acción | Dos mensajes en 30 días: novedades de los géneros que compraba e invitación al próximo evento |
| Final y supresión | Quien no compre ni venga a un evento en los 60 días siguientes deja de recibir mensajes de reactivación durante 12 meses. **Especificado, no construido:** el CRM todavía no registra envíos, así que la supresión se aplicaría en la herramienta de envío. |
| Cómo sabremos si funcionó | % que vuelve a comprar o a un evento en 60 días, envío frente a control |

### Por qué este y no «solo compra en tienda y no tenemos su email»

Era el segmento 2 original. Al construirlo, el dato lo desmontó: **134** personas
solo compran en tienda sin email, pero solo **12** tienen algún permiso (SMS). Las otras
122 no pueden estar en ninguna audiencia. Esa idea no se pierde: pasa a ser un
**proceso en caja**, no una campaña (al pasar la tarjeta de socio de alguien sin email,
pedírselo y ofrecer a cambio avisos de las novedades de sus sagas). Sigue guardado en el
CRM como segmento para ver cómo crece cuando la caja empiece a pedir el email.

---

## Disparador · Sale el siguiente tomo de una saga que sigues

| | |
|---|---|
| Fila del menú del brief | La más cercana es *Bought a product with a known replacement cycle*: aquí el «siguiente producto» y su fecha se conocen de antemano |
| Evento que lo inicia | La fecha de publicación de un libro de una saga (catálogo: `libro.saga`, `libro.tomo`, `libro.fecha_publicacion`) |
| Quién entra | Quien compró el tomo N-1 y todavía no tiene el N |
| Excluidos | (1) Sin permiso de contacto. (2) Fichas marcadas para revisar: si una ficha mezcla a dos personas, el aviso le revelaría a una lo que compró la otra. (3) Quien ya compró el tomo N. |
| Grupo de control | 1 de cada 10, fijo por persona y saga (`en_grupo_control`, un hash: siempre el mismo resultado, sin azar ni orden de llegada). No recibe el aviso. |
| Mensaje | El día de la publicación: «Ya está aquí el tomo N», con opción de reservarlo en tienda |
| Cómo sabremos si funcionó | % que compra el tomo N en 30 días, envío frente a control |

**Quién entraría hoy** (vista `v_disparador_saga`):

| Lanzamiento | Compraron el tomo anterior | Sin permiso | Ficha por revisar | Entran |
|---|---:|---:|---:|---:|
| Crónicas del Relojero 5 · 15 dic 2026 | 17 | 10 | 4 | **3** |
| Inspectora Lasheras 6 · 20 ene 2027 | 12 | 10 | 1 | **1** |

### El límite que hay que decir en voz alta

Con 3 personas, un grupo de control de un solo lanzamiento no puede demostrar nada: no hay
nadie en él. El efecto solo se puede medir **sumando todos los lanzamientos del año**, y aun
así habrá que dar la diferencia con su margen de error, no un porcentaje suelto. Dos
acciones lo mejoran antes que cualquier mensaje:

1. Revisar las 4 fichas marcadas antes del 15 de diciembre (están en *Identidad y revisión*).
2. Conseguir permiso de quienes compran sagas: en 20 de los 29 casos (persona y lanzamiento)
   el lector no lo ha dado.

---

## Lo que haría falta para medir de verdad

- Registrar los envíos (quién recibió qué y cuándo) como un tipo más de interacción. Sin eso
  no hay supresión automática ni comparación limpia.
- Comparar envío y control con un intervalo de confianza (por ejemplo, intervalo de Wilson
  para cada proporción). Con audiencias de menos de 100 personas, la conclusión honesta
  será a menudo «todavía no se puede saber».
