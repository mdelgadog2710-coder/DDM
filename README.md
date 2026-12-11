# Librería Guindalera · CRM

**Web:** <https://ddm-six.vercel.app> (sin inicio de sesión) · Proyecto universitario: **el negocio
y todos los datos son inventados.**

## El negocio y el problema

Librería Guindalera es una librería de barrio de Madrid con tienda, web y un programa de
presentaciones y clubes de lectura. Sus clientes están repartidos en cuatro sitios que no se
hablan: las altas de la web, los pedidos web, la caja de la tienda (tarjeta de socio) y las
inscripciones a eventos. La misma lectora puede contar como tres personas, nadie sabe quién dio
permiso para recibir qué, y cada novedad se envía a toda la lista. Este CRM une las cuatro
fuentes en **una ficha por persona**, con su historial, su etapa y sus permisos, y construye
audiencias que solo incluyen a quien puede recibirlas.

## El modelo, en un diagrama

```mermaid
flowchart LR
  A[Altas web] --> R{Regla de identidad}
  P[Pedidos web] --> R
  T[Caja · tarjeta de socio] --> R
  E[Inscripciones a eventos] --> R
  R --> L[Lector · CRM-00123]
  L --- C[Permisos por canal]
  L --- I[Compras, asistencias, altas]
  L --> S[Segmentos: reglas, no listas]
```

Detalle de tablas, claves y relaciones: [docs/modelo-datos.md](docs/modelo-datos.md).

## La regla de identidad, en cinco líneas

1. **Mismo email** → es la misma persona (1.533 filas).
2. **Misma tarjeta de socio o mismo móvil** → la misma persona (852).
3. **Mismo móvil pero otro email** → se une, pero **se marca para revisar** (13).
4. **Solo coincide el nombre** → **no se une**: dos fichas y una pareja en la cola de revisión (58).
5. **Nada coincide** → persona nueva (564).

Unir no borra nada y se puede deshacer. Se puede ver en la pantalla *Identidad y revisión* y en
cada ficha, fila por fila.

## Los seis números de calidad

| | Cifra | De |
|---|---:|---:|
| Personas con un email utilizable | 415 (69,9 %) | 594 personas |
| Personas con permiso de contacto | 241 (40,6 %) | 594 personas |
| Filas reconocidas como alguien ya conocido | 2.398 (79,4 %) | 3.020 filas enlazadas |
| Filas de origen sin resolver | 16 (0,5 %) | 3.036 filas identificables |
| Personas sin ninguna interacción en 24 meses | 125 (21 %) | 594 personas |
| Personas que no se pueden contactar por ningún canal | 353 (59,4 %) | 594 personas |

Además, **525 de 937 tickets de caja (56 %) se pagaron sin tarjeta de socio**: no sabemos de
quién son. Es el mayor agujero de datos de la librería. Cifras en vivo en la pantalla *Calidad de
datos*.

## Activación

Dos segmentos funcionando y un disparador, explicados en [docs/plan-activacion.md](docs/plan-activacion.md):
potenciales con permiso que nunca han comprado (84), personas con permiso y sin actividad en
9 meses (88), y el aviso «sale el siguiente tomo de tu saga», con su grupo de control.

## Lo siguiente que construiría

1. **Pedir el email en caja** al pasar la tarjeta de un socio que no lo tiene, y animar a
   identificarse antes de pagar: es lo que más audiencia abre.
2. **Registrar los envíos** en el CRM, para suprimir a quien no responde y medir contra el grupo
   de control sin hacerlo a mano.
3. **Resolver la cola de revisión** desde la pantalla (unir o descartar cada pareja), con
   registro de quién decidió.

---

### Para quien revise el código

- Next.js 16 + TypeScript + Tailwind (en Vercel), Supabase (Postgres). La web solo usa la clave
  **pública**; la base solo le deja leer y guardar definiciones de segmentos.
- `supabase/` esquema y migraciones (la limpieza y la regla de identidad están en SQL, dentro de
  la base: se ejecutan donde están los datos, de forma repetible). `scripts/` generador de datos
  y cargadores. `app/` las pantallas. `docs/` decisiones, modelo, plan de activación y log de IA.
- Comprobaciones: `npm test` (38 pruebas sobre una copia local de la base, incluida la regla de
  identidad contra la «verdad» del generador) y `npm run verificar-supabase` (la base real coincide
  con la copia local y la clave pública no puede escribir).
- Hecho con ayuda de IA (Claude Code), que escribió el código y los commits bajo la dirección del
  autor: ver [docs/log-ia.md](docs/log-ia.md).
