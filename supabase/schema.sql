-- =====================================================================
-- Librería Guindalera · CRM · esquema de base de datos
-- Fuente de verdad del esquema: este archivo. Se aplica en Supabase como
-- migración; si cambia, se cambia aquí primero.
-- Decisiones de las que sale cada tabla: docs/decisiones.md
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Ajustes
-- fecha_referencia fija el "hoy" con el que se calculan etapas y
-- recencias. Si es NULL se usa la fecha actual. Fijarla hace que las
-- cifras del README sean reproducibles; dejarla en NULL hace que el CRM
-- "envejezca" con el calendario real.
-- ---------------------------------------------------------------------
create table ajustes (
  id               boolean primary key default true check (id),  -- una sola fila
  fecha_referencia date
);
insert into ajustes (id, fecha_referencia) values (true, null);

create function hoy() returns date
language sql stable set search_path = public as $$
  select coalesce((select fecha_referencia from ajustes), current_date)
$$;

-- ---------------------------------------------------------------------
-- 1. Fuentes, tal como llegan. Todo es texto: no se limpia nada aquí.
--    Nunca apuntan a un lector; se unen solo vía enlace_fuente.
-- ---------------------------------------------------------------------
create table src_web_alta (
  cuenta_id       text primary key,
  email           text,
  nombre          text,
  telefono        text,
  fecha_alta      text,
  acepta_boletin  text,
  cargado_en      timestamptz not null default now()
);

create table src_web_pedido (
  linea_id    text primary key,
  pedido_id   text not null,
  email       text,
  fecha       text,
  isbn        text,
  importe     text,
  es_regalo   text,
  cargado_en  timestamptz not null default now()
);

create table src_tpv_ticket (
  linea_id          text primary key,
  ticket_id         text not null,
  num_tarjeta       text,            -- vacío = venta anónima, no entra en el CRM
  nombre_titular    text,
  telefono_titular  text,
  fecha             text,
  isbn              text,
  importe           text,
  cargado_en        timestamptz not null default now()
);

create table src_evento_inscripcion (
  inscripcion_id  text primary key,
  evento_id       text,
  nombre          text,
  telefono        text,
  email           text,             -- opcional
  fecha_inscripcion text,
  asistio         text,
  acepta_avisos   text,
  cargado_en      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Capa de negocio: catálogo y eventos
-- ---------------------------------------------------------------------
create table libro (
  isbn              text primary key,
  titulo            text not null,
  autor             text not null,
  genero            text not null,
  saga              text,           -- NULL si no pertenece a una saga
  tomo              int check (tomo > 0),
  fecha_publicacion date not null,
  check ((saga is null) = (tomo is null))
);

create table evento (
  evento_id  text primary key,
  tipo       text not null check (tipo in ('presentacion','firma','club')),
  titulo     text not null,
  autor      text,
  fecha      timestamptz not null
);

-- ---------------------------------------------------------------------
-- 3. El lector: identificador propio del CRM, nunca un dato de fuente
-- ---------------------------------------------------------------------
create table lector (
  lector_id      bigint generated always as identity primary key,
  nombre         text,
  codigo_postal  text,
  merged_into    bigint references lector(lector_id),
  creado         timestamptz not null default now(),
  check (merged_into is null or merged_into <> lector_id)
);

-- Una dirección o un teléfono pertenece a una sola persona.
create table lector_email (
  email_norm  text primary key,
  lector_id   bigint not null references lector(lector_id),
  principal   boolean not null default false
);

create table lector_telefono (
  telefono_norm  text primary key,
  lector_id      bigint not null references lector(lector_id),
  principal      boolean not null default false
);

-- Historial de consentimiento por canal. El estado vigente es la fila
-- más reciente de cada (lector, canal): ver v_consentimiento_vigente.
create table consentimiento (
  consentimiento_id  bigint generated always as identity primary key,
  lector_id          bigint not null references lector(lector_id),
  canal              text not null check (canal in ('email','sms')),
  estado             text not null check (estado in ('otorgado','retirado')),
  origen             text not null check (origen in ('web','evento','tienda')),
  fecha              date not null,
  fuente             text not null,
  fila_origen_id     text not null,
  unique (fuente, fila_origen_id, canal)
);

-- ---------------------------------------------------------------------
-- 4. Resolución de identidad
-- ---------------------------------------------------------------------
-- Cada fila de fuente resuelta en un lector, y qué pasada lo decidió.
create table enlace_fuente (
  enlace_id       bigint generated always as identity primary key,
  lector_id       bigint not null references lector(lector_id),
  fuente          text not null check (fuente in
                    ('web_alta','web_pedido','tpv_ticket','evento_inscripcion')),
  fila_origen_id  text not null,
  pasada          smallint not null check (pasada between 1 and 5),
  metodo          text not null,
  puntuacion      numeric,
  revisar         boolean not null default false,
  creado          timestamptz not null default now(),
  unique (fuente, fila_origen_id)   -- una fila resuelve, como mucho, en un lector
);

-- Pasada 4: posibles duplicados por nombre. No se fusionan solos.
create table cola_revision (
  revision_id       bigint generated always as identity primary key,
  fuente            text not null,
  fila_origen_id    text not null,
  lector_nuevo      bigint not null references lector(lector_id),
  lector_candidato  bigint not null references lector(lector_id),
  motivo            text not null,
  estado            text not null default 'pendiente'
                      check (estado in ('pendiente','fusionado','descartado')),
  creado            timestamptz not null default now(),
  unique (fuente, fila_origen_id, lector_candidato)
);

-- ---------------------------------------------------------------------
-- 5. Lo que pasa: una fila por línea de compra, alta o asistencia
-- ---------------------------------------------------------------------
create table interaccion (
  interaccion_id  bigint generated always as identity primary key,
  lector_id       bigint not null references lector(lector_id),
  fecha           timestamptz not null,
  tipo            text not null check (tipo in
                    ('alta_web','compra_web','compra_tienda','asistencia_evento')),
  transaccion_id  text,            -- nº de pedido o ticket: una compra = una transacción
  isbn            text references libro(isbn),
  evento_id       text references evento(evento_id),
  importe_eur     numeric(10,2),
  fuente          text not null,
  fila_origen_id  text not null,
  unique (fuente, fila_origen_id, tipo)          -- idempotencia
);
create index on interaccion (lector_id, fecha);

-- ---------------------------------------------------------------------
-- 6. Segmentos: se guarda la regla, no la lista
-- ---------------------------------------------------------------------
create table segmento (
  segmento_id  bigint generated always as identity primary key,
  nombre       text not null,
  definicion   jsonb not null,
  creado       timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 7. Vistas: todo lo derivado se calcula, nada se escribe a mano
-- ---------------------------------------------------------------------
create view v_consentimiento_vigente with (security_invoker = true) as
select distinct on (lector_id, canal)
  lector_id, canal, estado, origen, fecha
from consentimiento
order by lector_id, canal, fecha desc, consentimiento_id desc;

-- Etapas (docs/decisiones.md §4). "Una compra" = una transacción (pedido o
-- ticket), no una línea. Solo las compras cuentan para la etapa; la
-- asistencia a eventos cuenta como actividad para la recencia.
create view v_lector with (security_invoker = true) as
with compras as (
  select lector_id,
         count(distinct transaccion_id)                              as compras,
         count(distinct transaccion_id)
           filter (where fecha >= hoy() - interval '6 months')        as compras_6m,
         max(fecha)                                                   as ultima_compra,
         sum(importe_eur)                                             as importe_total
  from interaccion
  where tipo in ('compra_web','compra_tienda')
  group by lector_id
),
actividad as (
  select lector_id, max(fecha) as ultima_actividad
  from interaccion
  where tipo in ('compra_web','compra_tienda','asistencia_evento')
  group by lector_id
)
select
  l.lector_id,
  l.nombre,
  l.codigo_postal,
  (select email_norm from lector_email e
    where e.lector_id = l.lector_id order by principal desc, email_norm limit 1)
                                                         as email,
  (select telefono_norm from lector_telefono t
    where t.lector_id = l.lector_id order by principal desc, telefono_norm limit 1)
                                                         as telefono,
  coalesce(c.compras, 0)                                 as compras,
  coalesce(c.compras_6m, 0)                              as compras_6m,
  coalesce(c.importe_total, 0)                           as importe_total,
  c.ultima_compra,
  a.ultima_actividad,
  (hoy() - a.ultima_actividad::date)                     as dias_sin_actividad,
  case
    when coalesce(c.compras, 0) = 0                                    then 'potencial'
    when c.compras = 1 and c.ultima_compra >= hoy() - interval '5 months' then 'nuevo'
    when c.compras = 1                                                  then 'desactivado'
    when c.compras_6m >= 3                                              then 'habitual'
    when c.compras >= 3 and c.ultima_compra < hoy() - interval '9 months' then 'dormido'
    else 'ocasional'
  end                                                    as etapa,
  coalesce(ce.estado = 'otorgado', false)                as permiso_email,
  coalesce(cs.estado = 'otorgado', false)                as permiso_sms,
  case   -- prioridad: email antes que SMS (decisión §3)
    when ce.estado = 'otorgado' and exists
         (select 1 from lector_email e where e.lector_id = l.lector_id) then 'email'
    when cs.estado = 'otorgado' and exists
         (select 1 from lector_telefono t where t.lector_id = l.lector_id) then 'sms'
  end                                                    as canal_contacto
from lector l
left join compras   c  on c.lector_id = l.lector_id
left join actividad a  on a.lector_id = l.lector_id
left join v_consentimiento_vigente ce on ce.lector_id = l.lector_id and ce.canal = 'email'
left join v_consentimiento_vigente cs on cs.lector_id = l.lector_id and cs.canal = 'sms'
where l.merged_into is null;

-- Base de TODA audiencia: solo lectores con un canal permitido y alcanzable.
-- Los segmentos se construyen siempre sobre esta vista, nunca sobre v_lector.
create view v_audiencia_base with (security_invoker = true) as
select * from v_lector where canal_contacto is not null;

-- ---------------------------------------------------------------------
-- 8. Acceso desde la web (clave pública "anon"): solo lectura, salvo
--    guardar definiciones de segmentos. Los datos son inventados.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'ajustes','src_web_alta','src_web_pedido','src_tpv_ticket',
    'src_evento_inscripcion','libro','evento','lector','lector_email',
    'lector_telefono','consentimiento','enlace_fuente','cola_revision',
    'interaccion','segmento']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy lectura_publica on %I for select to anon, authenticated using (true)', t);
    execute format('grant select on %I to anon, authenticated', t);
  end loop;
end $$;

create policy guardar_segmento on segmento for insert to anon, authenticated
  with check (char_length(nombre) between 1 and 80
              and pg_column_size(definicion) < 4000);
grant insert on segmento to anon, authenticated;

grant select on v_consentimiento_vigente, v_lector, v_audiencia_base
  to anon, authenticated;
grant execute on function hoy() to anon, authenticated;
