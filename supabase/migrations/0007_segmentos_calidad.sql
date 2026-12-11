-- =====================================================================
-- 0007 · Segmentos (fase 8), disparador de saga y panel de calidad (fase 9)
--
-- 1. v_lector gana atributos derivados para los criterios de segmento
--    (se añaden AL FINAL: las columnas existentes no cambian).
-- 2. audiencia(def): traduce la definición JSON de un segmento a una consulta
--    sobre v_audiencia_base. El permiso NO es un criterio: la consulta parte
--    siempre de la vista que ya excluye a quien no ha dado permiso, y no hay
--    forma de pedirle otra cosa. Campos y operadores en lista blanca; los
--    valores van siempre entre comillas (format %L): no hay inyección SQL.
-- 3. v_disparador_saga: quién entra en el aviso de "sale el siguiente tomo".
-- 4. v_calidad: los seis números del panel, cada uno con su denominador.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1 · Atributos derivados nuevos
-- ---------------------------------------------------------------------
create or replace view v_lector with (security_invoker = true) as
with inter as (
  select r.raiz, i.*, (i.fecha at time zone 'Europe/Madrid')::date as dia
  from interaccion i join v_raiz r on r.lector_id = i.lector_id
),
compras as (
  select raiz,
         count(distinct transaccion_id)                                   as compras,
         count(distinct transaccion_id)
           filter (where dia >= (hoy() - interval '6 months')::date)       as compras_6m,
         max(dia)                                                          as ultima_compra,
         sum(importe_eur)                                                  as importe_total,
         count(distinct transaccion_id) filter (where tipo = 'compra_web')    as compras_web,
         count(distinct transaccion_id) filter (where tipo = 'compra_tienda') as compras_tienda
  from inter
  where tipo in ('compra_web','compra_tienda')
  group by raiz
),
actividad as (
  select raiz,
         max(dia) filter (where tipo in ('compra_web','compra_tienda','asistencia_evento')) as ultima_actividad,
         count(distinct evento_id) filter (where tipo = 'asistencia_evento')                as eventos_asistidos,
         max(dia)                                                                            as ultima_interaccion,
         (array_agg(fuente order by fecha, interaccion_id))[1]                              as primera_fuente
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
  case
    when ce.estado = 'otorgado' and em.email is not null    then 'email'
    when cs.estado = 'otorgado' and te.telefono is not null then 'sms'
  end                                                        as canal_contacto,
  -- nuevas (0007)
  coalesce(c.compras_web, 0)                                 as compras_web,
  coalesce(c.compras_tienda, 0)                              as compras_tienda,
  (em.email is not null)                                     as tiene_email,
  (hoy() - c.ultima_compra)                                  as dias_desde_ultima_compra,
  a.ultima_interaccion,
  a.primera_fuente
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

create or replace view v_audiencia_base with (security_invoker = true) as
select * from v_lector where canal_contacto is not null;

-- ---------------------------------------------------------------------
-- 2 · Segmentos: de JSON a consulta
--
-- Formato: {"reglas": [{"campo": "compras", "op": ">=", "valor": 2}, ...]}
-- Todas las reglas se combinan con Y. Sin reglas = toda la audiencia base.
-- ---------------------------------------------------------------------
create function condicion_segmento(def jsonb) returns text
language plpgsql immutable set search_path = public as $$
declare
  r jsonb; campo text; op text; v jsonb;
  partes text[] := array['true'];
  numericos text[] := array['compras','compras_6m','compras_web','compras_tienda','importe_total',
                            'eventos_asistidos','dias_sin_actividad','dias_desde_ultima_compra','n_fuentes'];
  listas    text[] := array['etapa','canal_contacto','primera_fuente'];
  booleanos text[] := array['tiene_email','permiso_email','permiso_sms'];
begin
  if def is null or jsonb_typeof(def) <> 'object' or jsonb_typeof(def->'reglas') is distinct from 'array' then
    raise exception 'La definición debe ser {"reglas": [...]}';
  end if;
  if jsonb_array_length(def->'reglas') > 10 then
    raise exception 'Como máximo 10 reglas';
  end if;
  for r in select * from jsonb_array_elements(def->'reglas') loop
    campo := r->>'campo'; op := r->>'op'; v := r->'valor';
    if campo = any(numericos) then
      if op not in ('>=', '<=', '=') or jsonb_typeof(v) is distinct from 'number' then
        raise exception 'Regla no válida para %: %', campo, r;
      end if;
      partes := partes || format('%I %s %L::numeric', campo, op, v #>> '{}');
    elsif campo = any(listas) then
      if op not in ('en', 'no_en') or jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v) = 0 then
        raise exception 'Regla no válida para %: %', campo, r;
      end if;
      partes := partes || format('%s(%I in (select jsonb_array_elements_text(%L::jsonb)))',
                                 case op when 'en' then '' else 'not ' end, campo, v::text);
    elsif campo = any(booleanos) then
      if op <> '=' or jsonb_typeof(v) is distinct from 'boolean' then
        raise exception 'Regla no válida para %: %', campo, r;
      end if;
      partes := partes || format('%I = %L::boolean', campo, v #>> '{}');
    else
      raise exception 'Campo no permitido: %', coalesce(campo, '(vacío)');
    end if;
  end loop;
  return array_to_string(partes, ' and ');
end $$;

-- La audiencia de un segmento. Siempre sobre v_audiencia_base: quien no ha dado
-- permiso no puede salir aquí, defina lo que defina el usuario.
create function audiencia(def jsonb) returns setof v_audiencia_base
language plpgsql stable set search_path = public as $$
begin
  return query execute
    'select * from v_audiencia_base where ' || condicion_segmento(def) || ' order by lector_id';
end $$;

-- Solo se guardan definiciones válidas
drop policy guardar_segmento on segmento;
create policy guardar_segmento on segmento for insert to anon, authenticated
  with check (char_length(nombre) between 1 and 80
              and pg_column_size(definicion) < 4000
              and condicion_segmento(definicion) is not null);

grant execute on function condicion_segmento(jsonb), audiencia(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3 · Disparador: "sale el siguiente tomo de una saga que sigues"
--
-- Evento:     un libro de una saga con fecha de publicación posterior a hoy().
-- Entra:      quien compró el tomo anterior (N-1) y aún no tiene el N.
-- Excluidos:  sin permiso de contacto (la vista parte de v_audiencia_base) y
--             fichas marcadas para revisar: podrían mezclar a dos personas y
--             el mensaje revelaría la compra de una a la otra.
-- Control:    10 % fijo por persona y saga (hash md5), no recibe el aviso.
--             Se mide: % que compra el tomo N en 30 días, envío vs control.
-- ---------------------------------------------------------------------
-- Grupo de control: 10 % fijo por persona y clave (aquí, la saga). Mismo
-- resultado siempre (md5), sin depender del orden de llegada ni del azar.
create function en_grupo_control(p_lector bigint, p_clave text) returns boolean
language sql immutable set search_path = public as $$
  select ('x' || substr(md5(p_lector::text || '|' || p_clave), 1, 7))::bit(28)::int % 10 = 0
$$;

create view v_disparador_saga with (security_invoker = true) as
with compras_saga as (
  select r.raiz, l.saga, l.tomo, min(i.fecha) as primera_compra
  from interaccion i
  join v_raiz r on r.lector_id = i.lector_id
  join libro l on l.isbn = i.isbn
  where i.tipo in ('compra_web', 'compra_tienda') and l.saga is not null
  group by r.raiz, l.saga, l.tomo
)
select la.isbn, la.titulo, la.saga, la.tomo, la.fecha_publicacion,
       a.lector_id, a.nombre, a.canal_contacto,
       ant.primera_compra as compro_tomo_anterior,
       case when en_grupo_control(a.lector_id, la.saga) then 'control' else 'envio' end as grupo
from libro la
join compras_saga ant on ant.saga = la.saga and ant.tomo = la.tomo - 1
join v_audiencia_base a on a.lector_id = ant.raiz
where la.saga is not null
  and la.fecha_publicacion > hoy()
  and not a.revisar
  and not exists (select 1 from compras_saga ya
                  where ya.raiz = ant.raiz and ya.saga = la.saga and ya.tomo = la.tomo);

-- Lo que el disparador deja fuera, para poder explicarlo con cifras
create view v_disparador_saga_excluidos with (security_invoker = true) as
with compras_saga as (
  select r.raiz, l.saga, l.tomo
  from interaccion i
  join v_raiz r on r.lector_id = i.lector_id
  join libro l on l.isbn = i.isbn
  where i.tipo in ('compra_web', 'compra_tienda') and l.saga is not null
  group by r.raiz, l.saga, l.tomo
)
select la.isbn, la.titulo,
       count(*)                                             as compraron_tomo_anterior,
       count(*) filter (where v.canal_contacto is null)     as sin_permiso,
       count(*) filter (where v.canal_contacto is not null and v.revisar) as ficha_por_revisar
from libro la
join compras_saga ant on ant.saga = la.saga and ant.tomo = la.tomo - 1
join v_lector v on v.lector_id = ant.raiz
where la.saga is not null and la.fecha_publicacion > hoy()
group by la.isbn, la.titulo;

grant select on v_disparador_saga, v_disparador_saga_excluidos to anon, authenticated;
grant execute on function en_grupo_control(bigint, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4 · Panel de calidad: seis números, cada uno con su denominador
-- ---------------------------------------------------------------------
create view v_calidad with (security_invoker = true) as
with p as (select * from v_lector),
filas as (
  select count(*) as identificables,
         count(*) filter (where exists (select 1 from enlace_fuente e
                                        where e.fuente = f.fuente and e.fila_origen_id = f.fila_origen_id)) as enlazadas
  from v_fila_fuente f
)
select 1 as orden, 'Personas con un email utilizable' as indicador,
       (select count(*) from p where email is not null) as valor,
       (select count(*) from p) as denominador, 'personas' as unidad,
       'Techo de cualquier audiencia por email: un email que no pasa la validación no cuenta.' as explicacion
union all
select 2, 'Personas con permiso de contacto',
       (select count(*) from p where canal_contacto is not null), (select count(*) from p), 'personas',
       'El techo legal: solo ellas pueden entrar en una audiencia (email o SMS, con su dato).'
union all
select 3, 'Filas reconocidas como alguien ya conocido (duplicados unidos)',
       (select count(*) from enlace_fuente where pasada in (1, 2, 3)), (select enlazadas from filas), 'filas enlazadas',
       'Filas que, sin el CRM, habrían sido una persona "nueva". Además ' ||
       (select count(*) from fusion) || ' fichas se unieron a otra.'
union all
select 4, 'Filas de origen sin resolver',
       (select identificables - enlazadas from filas), (select identificables from filas), 'filas identificables',
       'Sin email, móvil ni tarjeta válidos: no se pueden atribuir a nadie. Aparte, las ventas de caja sin tarjeta son anónimas.'
union all
select 5, 'Personas sin ninguna interacción en 24 meses',
       (select count(*) from p where ultima_interaccion is null or ultima_interaccion < (hoy() - interval '24 months')::date),
       (select count(*) from p), 'personas',
       'Base caducada: ni compra, ni evento, ni alta en dos años.'
union all
select 6, 'Personas a las que no se puede contactar por ningún canal',
       (select count(*) from p where canal_contacto is null), (select count(*) from p), 'personas',
       'Se guardan pero no se pueden usar: sin permiso, o con permiso en un canal del que no tenemos el dato.';

-- Ventas de caja anónimas (sin tarjeta de socio): no entran en el CRM, pero se cuentan
create view v_ventas_anonimas with (security_invoker = true) as
select count(distinct ticket_id) filter (where nullif(btrim(num_tarjeta), '') is null) as tickets_anonimos,
       count(distinct ticket_id)                                                      as tickets_total
from src_tpv_ticket;

grant select on v_calidad, v_ventas_anonimas to anon, authenticated;
