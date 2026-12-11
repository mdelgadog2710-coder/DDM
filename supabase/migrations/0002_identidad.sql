-- =====================================================================
-- 0002 · Identidad: tarjeta de lector, registro de fusiones y "raíz"
--
-- Una fusión NO mueve nada: el lector absorbido queda en la tabla con
-- merged_into apuntando al superviviente, y todo lo que colgaba de él
-- (emails, teléfonos, interacciones, enlaces) sigue apuntando a su número
-- original. Las vistas agrupan por la "raíz" (el superviviente final).
-- Así deshacer una fusión es poner merged_into a NULL: nada más cambia.
-- =====================================================================

-- La tarjeta de lector también identifica (decisión 5a: la tarjeta es del titular)
create table lector_tarjeta (
  num_tarjeta  text primary key,
  lector_id    bigint not null references lector(lector_id)
);

-- Nombre normalizado, para la pasada 4 (solo comparación; se muestra "nombre")
alter table lector add column nombre_norm text;
create index on lector (nombre_norm) where merged_into is null;

-- Registro de cada fusión: quién absorbió a quién, por qué regla y con qué fila
create table fusion (
  fusion_id       bigint generated always as identity primary key,
  absorbido       bigint not null unique references lector(lector_id),
  superviviente   bigint not null references lector(lector_id),
  pasada          smallint not null check (pasada between 1 and 5),
  motivo          text not null,
  fuente          text not null,
  fila_origen_id  text not null,
  revisar         boolean not null default true,
  creado          timestamptz not null default now()
);

-- Raíz de cada lector: sigue merged_into hasta el superviviente final
create view v_raiz with (security_invoker = true) as
with recursive r as (
  select lector_id, lector_id as raiz from lector where merged_into is null
  union all
  select l.lector_id, r.raiz from lector l join r on l.merged_into = r.lector_id
)
select lector_id, raiz from r;

create function raiz(p_lector bigint) returns bigint
language plpgsql stable set search_path = public as $$
declare actual bigint := p_lector; siguiente bigint;
begin
  if p_lector is null then return null; end if;
  loop
    select merged_into into siguiente from lector where lector_id = actual;
    exit when siguiente is null;
    actual := siguiente;
  end loop;
  return actual;
end $$;

-- Fecha de referencia fija: las cifras del README son reproducibles
update ajustes set fecha_referencia = '2026-12-01';

-- ---------------------------------------------------------------------
-- Vistas recalculadas por raíz
-- ---------------------------------------------------------------------
drop view v_audiencia_base;
drop view v_lector;
drop view v_consentimiento_vigente;

create view v_consentimiento_vigente with (security_invoker = true) as
select distinct on (r.raiz, c.canal)
  r.raiz as lector_id, c.canal, c.estado, c.origen, c.fecha
from consentimiento c
join v_raiz r on r.lector_id = c.lector_id
order by r.raiz, c.canal, c.fecha desc, c.consentimiento_id desc;

create view v_lector with (security_invoker = true) as
with inter as (
  -- "dia" = fecha local de Madrid. Las etapas se calculan por días de calendario
  -- en Madrid, no por instantes UTC (si no, un pedido del 1 de junio a las 00:30
  -- contaría como 31 de mayo).
  select r.raiz, i.*, (i.fecha at time zone 'Europe/Madrid')::date as dia
  from interaccion i join v_raiz r on r.lector_id = i.lector_id
),
compras as (
  select raiz,
         count(distinct transaccion_id)                                   as compras,
         count(distinct transaccion_id)
           filter (where dia >= (hoy() - interval '6 months')::date)       as compras_6m,
         max(dia)                                                          as ultima_compra,
         sum(importe_eur)                                                  as importe_total
  from inter
  where tipo in ('compra_web','compra_tienda')
  group by raiz
),
actividad as (
  select raiz,
         max(dia) filter (where tipo in ('compra_web','compra_tienda','asistencia_evento')) as ultima_actividad,
         count(distinct evento_id) filter (where tipo = 'asistencia_evento')                as eventos_asistidos
  from inter
  group by raiz
),
emails as (
  select r.raiz, min(e.email_norm) as email, count(*) as n_emails
  from lector_email e join v_raiz r on r.lector_id = e.lector_id group by r.raiz
),
telefonos as (
  select r.raiz, min(t.telefono_norm) as telefono, count(*) as n_telefonos
  from lector_telefono t join v_raiz r on r.lector_id = t.lector_id group by r.raiz
),
tarjetas as (
  select r.raiz, min(t.num_tarjeta) as tarjeta
  from lector_tarjeta t join v_raiz r on r.lector_id = t.lector_id group by r.raiz
),
fuentes as (
  select r.raiz, count(distinct f.fuente) as n_fuentes, count(*) as n_filas,
         bool_or(f.revisar) as revisar
  from enlace_fuente f join v_raiz r on r.lector_id = f.lector_id group by r.raiz
),
fusiones as (
  select r.raiz, count(*) as n_fusiones
  from fusion fu join v_raiz r on r.lector_id = fu.absorbido group by r.raiz
)
select
  l.lector_id,
  l.nombre,
  em.email,
  coalesce(em.n_emails, 0)                                   as n_emails,
  te.telefono,
  coalesce(te.n_telefonos, 0)                                as n_telefonos,
  ta.tarjeta,
  coalesce(fu.n_fuentes, 0)                                  as n_fuentes,
  coalesce(fu.n_filas, 0)                                    as n_filas,
  (coalesce(fu.revisar, false) or exists
    (select 1 from fusion x join v_raiz r on r.lector_id = x.absorbido
      where r.raiz = l.lector_id and x.revisar))             as revisar,
  coalesce(fs.n_fusiones, 0)                                 as n_fusiones,
  coalesce(c.compras, 0)                                     as compras,
  coalesce(c.compras_6m, 0)                                  as compras_6m,
  coalesce(c.importe_total, 0)                               as importe_total,
  c.ultima_compra,
  a.ultima_actividad,
  coalesce(a.eventos_asistidos, 0)                           as eventos_asistidos,
  (hoy() - a.ultima_actividad)                               as dias_sin_actividad,
  case
    when coalesce(c.compras, 0) = 0                                                then 'potencial'
    when c.compras = 1 and c.ultima_compra >= (hoy() - interval '5 months')::date then 'nuevo'
    when c.compras = 1                                                              then 'desactivado'
    when c.compras_6m >= 3                                                          then 'habitual'
    when c.compras >= 3 and c.ultima_compra < (hoy() - interval '9 months')::date  then 'dormido'
    else 'ocasional'
  end                                                        as etapa,
  coalesce(ce.estado = 'otorgado', false)                    as permiso_email,
  coalesce(cs.estado = 'otorgado', false)                    as permiso_sms,
  case   -- prioridad: email antes que SMS (decisión §3)
    when ce.estado = 'otorgado' and em.email is not null    then 'email'
    when cs.estado = 'otorgado' and te.telefono is not null then 'sms'
  end                                                        as canal_contacto
from lector l
left join compras   c  on c.raiz = l.lector_id
left join actividad a  on a.raiz = l.lector_id
left join emails    em on em.raiz = l.lector_id
left join telefonos te on te.raiz = l.lector_id
left join tarjetas  ta on ta.raiz = l.lector_id
left join fuentes   fu on fu.raiz = l.lector_id
left join fusiones  fs on fs.raiz = l.lector_id
left join v_consentimiento_vigente ce on ce.lector_id = l.lector_id and ce.canal = 'email'
left join v_consentimiento_vigente cs on cs.lector_id = l.lector_id and cs.canal = 'sms'
where l.merged_into is null;

-- Base de TODA audiencia: solo lectores con un canal permitido y alcanzable.
create view v_audiencia_base with (security_invoker = true) as
select * from v_lector where canal_contacto is not null;

-- ---------------------------------------------------------------------
-- Acceso público de lectura a lo nuevo
-- ---------------------------------------------------------------------
alter table lector_tarjeta enable row level security;
create policy lectura_publica on lector_tarjeta for select to anon, authenticated using (true);
alter table fusion enable row level security;
create policy lectura_publica on fusion for select to anon, authenticated using (true);
grant select on lector_tarjeta, fusion, v_raiz, v_consentimiento_vigente, v_lector, v_audiencia_base
  to anon, authenticated;
