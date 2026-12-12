# Log de IA

> **BORRADOR preparado por Claude.** Los apartados 1 y 2 son hechos comprobables del proyecto.
> Los apartados 3 y 4 son del autor: revisarlos, corregirlos y escribir el 4 con palabras propias.

**Cómo se trabajó.** No sé programar. Todo el código, las consultas SQL y los commits los
escribió Claude (Claude Code), siguiendo la guía técnica y mis decisiones de negocio; por eso
los commits aparecen firmados por Claude. El boceto del modelo de datos también lo hizo Claude
y yo lo acepté en lugar de dibujarlo a mano. Las decisiones del apartado 3 son mías.

## 1. Lo que pedí y salió bien a la primera

- Montar el proyecto (Next.js, Supabase, Vercel) y conectarlo todo.
- Generar datos inventados con defectos realistas y con la «verdad» guardada aparte
  (`data/verdad.json`), para poder comprobar la regla de identidad contra algo.
- Las funciones de limpieza (email, móvil, nombre, fechas, importes): pasaron sus pruebas.

## 2. Lo que hizo mal con total seguridad, y cómo se notó

| Error | Cómo se notó |
|---|---|
| Las etapas comparaban horas de Madrid con horas UTC: un pedido a las 00:30 del 1 de junio contaba como del 31 de mayo y dos personas salían en la etapa equivocada | Una prueba automática que recalcula las etapas por otro camino y las compara con la base: 2 discrepancias de 368 |
| Las horas de los eventos se guardaban en UTC (19:00 se convertía en 20:00 o 21:00) | Al preparar la carga real; se añadió una prueba |
| El generador etiquetaba como «teléfono incompleto» teléfonos que estaban completos, metía defectos en las personas trampa y compartía etiquetas entre filas | Las pruebas contra la verdad daban cifras que no cuadraban |
| ISBN de 14 cifras; líneas del mismo ticket con horas distintas | Revisión de los datos generados |
| Creó el proyecto de Vercel pidiendo inicio de sesión en todas las URL | **Lo noté yo**: al abrir la web en el móvil me pidió iniciar sesión |
| Escribió en el documento del modelo que las 7 fichas que mezclan a dos personas estaban marcadas para revisar. Falso: las 3 de email compartido no se pueden detectar | Al contrastar la frase con el informe de resolución antes de entregarla |
| Supuso que en el disparador de saga entraría bastante gente; entran 3 personas | La prueba del grupo de control falló: con 3 personas no hay grupo de control |
| El código de ficha (LG-00220) se confundía con el número de tarjeta de socio (LG-100045) | Mirando la captura de pantalla de una ficha |
| El panel decía que cada venta anónima era «una persona que no conocemos»: puede ser un socio que no enseñó la tarjeta | Revisión del texto del panel |
| Al proteger la función de resolución, quitó también el permiso al rol de servicio, que el script de carga necesitaba | Comprobando los permisos en la base antes de cargar |
| Solo probó la web con el móvil en modo claro: en modo oscuro el fondo pasaba a negro y el texto de las tarjetas blancas casi no se veía | **Lo vi yo** mirando la web en mi dispositivo. Después, una medición de contraste en las 7 páginas en modo oscuro (mínimo 4,5:1 de la norma WCAG): todo por encima |

**Lección:** casi todos se detectaron porque había algo independiente contra lo que comparar
(la verdad del generador, una segunda forma de calcular, una captura). Lo que Claude afirma
con seguridad no es prueba de nada.

## 3. Lo que decidí o corregí yo

- El negocio: una librería, porque conozco el sector. Propuse una cadena real; Claude lo
  desaconsejó (sería hacerse pasar por una empresa existente) y elegí una librería inventada.
- Las etapas y sus umbrales (nuevo 5 meses, habitual 3 compras en 6 meses, dormido 9 meses).
- No unir dos fichas solo por el nombre: «no puedo saber al 100 %».
- La tarjeta compartida es del titular; el email tiene prioridad sobre el SMS.
- Dudé de que la gente diera antes el móvil que el email, y propuse animar a identificarse
  como socio antes de pagar.
- La regla final «una persona, una ficha»: quien quiera menos mensajes retira el permiso de un
  canal (después de que la revisión mostrara que «hacerse dos cuentas» no funcionaba).
- Cambié el segundo segmento cuando los datos mostraron que solo 12 personas podían recibirlo.

## 4. Una cosa que ahora entiendo y antes no

*(Escribir con palabras propias. Ideas para elegir: por qué una fusión no borra nada; por qué
el permiso se filtra en la base y no en la pantalla; por qué un grupo de control de 3
personas no demuestra nada.)*
