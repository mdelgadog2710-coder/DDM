-- =====================================================================
-- 0004 · Resolución de identidad (fase 6 de la guía)
--
-- Regla, en orden (la primera que se cumple decide):
--   Pasada 1 · Mismo email normalizado                    -> alta: se une sola
--   Pasada 2 · Sin email en la fila (o ficha sin email):
--              mismo nº de tarjeta o mismo teléfono       -> alta: se une sola
--   Pasada 3 · Mismo teléfono, emails distintos;
--              o la fila une dos fichas que ya existían   -> media: se une y se MARCA
--   Pasada 4 · Mismo nombre normalizado, ningún email,
--              teléfono ni tarjeta en común               -> baja: NO se une;
--                                                            ficha nueva + cola de revisión
--   Pasada 5 · Nada coincide                              -> ficha nueva, y se cuenta
--
-- - Cada fila de fuente se resuelve una sola vez: una fila ya enlazada no se
--   vuelve a mirar. Ejecutar resolver() dos veces no crea nada nuevo.
-- - Cada decisión deja una fila en enlace_fuente con su pasada y su método.
-- - Una fila sin email, teléfono ni tarjeta válidos no se puede identificar:
--   no se enlaza y se cuenta como "sin resolver".
-- - Las filas se procesan en orden cronológico (como habrían llegado).
-- =====================================================================

-- Todas las filas identificables de las cuatro fuentes, ya normalizadas.
-- Las líneas de caja sin tarjeta (ventas anónimas) no entran.
create view v_fila_fuente with (security_invoker = true) as
select 'web_alta'::text as fuente, cuenta_id as fila_origen_id,
       parse_momento(fecha_alta) as momento,
       norm_email(email) as email, norm_telefono(telefono) as telefono,
       null::text as tarjeta, norm_nombre(nombre) as nombre_norm,
       nullif(btrim(regexp_replace(nombre, '\s+', ' ', 'g')), '') as nombre
from src_web_alta
union all
select 'web_pedido', linea_id, parse_momento(fecha),
       norm_email(email), null, null, null, null
from src_web_pedido
union all
select 'tpv_ticket', linea_id, parse_momento(fecha),
       null, norm_telefono(telefono_titular), nullif(btrim(num_tarjeta), ''),
       norm_nombre(nombre_titular),
       case when nombre_titular !~ '[0-9]' then nullif(btrim(regexp_replace(nombre_titular, '\s+', ' ', 'g')), '') end
from src_tpv_ticket
where nullif(btrim(num_tarjeta), '') is not null
union all
select 'evento_inscripcion', inscripcion_id, parse_momento(fecha_inscripcion),
       norm_email(email), norm_telefono(telefono), null,
       norm_nombre(nombre), nullif(btrim(regexp_replace(nombre, '\s+', ' ', 'g')), '')
from src_evento_inscripcion;

-- Une dos fichas: el absorbido queda apuntando al superviviente.
create function fusionar(p_absorbido bigint, p_superviviente bigint, p_pasada smallint,
                         p_motivo text, p_fuente text, p_fila text)
returns void language plpgsql set search_path = public as $$
begin
  if p_absorbido = p_superviviente then return; end if;
  update lector set merged_into = p_superviviente where lector_id = p_absorbido;
  insert into fusion (absorbido, superviviente, pasada, motivo, fuente, fila_origen_id, revisar)
  values (p_absorbido, p_superviviente, p_pasada, p_motivo, p_fuente, p_fila, true);
end $$;

create function resolver() returns jsonb
language plpgsql set search_path = public as $$
declare
  r record;
  v_email bigint; v_tel bigint; v_tarjeta bigint;
  destino bigint; pas smallint; met text; punt numeric; rev boolean;
  n_pasada int[] := array[0,0,0,0,0];
  n_fusiones int := 0; n_sin_id int := 0; n_cola int := 0; n_filas int := 0;
  n_inter int; n_consent int;
begin
  for r in
    select f.* from v_fila_fuente f
    where not exists (select 1 from enlace_fuente e
                      where e.fuente = f.fuente and e.fila_origen_id = f.fila_origen_id)
    order by f.momento nulls last, f.fuente, f.fila_origen_id
  loop
    n_filas := n_filas + 1;
    if r.email is null and r.telefono is null and r.tarjeta is null then
      n_sin_id := n_sin_id + 1;
      continue;
    end if;

    v_email   := raiz((select lector_id from lector_email    where email_norm    = r.email));
    v_tel     := raiz((select lector_id from lector_telefono where telefono_norm = r.telefono));
    v_tarjeta := raiz((select lector_id from lector_tarjeta  where num_tarjeta   = r.tarjeta));
    rev := false; punt := null;

    if v_email is not null then
      -- Pasada 1: el email ya es de alguien
      destino := v_email; pas := 1; met := 'email'; punt := 1.0;
      if v_tel is not null and v_tel <> v_email then
        -- La fila trae el email de una ficha y el teléfono de otra: une las dos fichas
        perform fusionar(v_tel, v_email, 3::smallint,
          'la fila trae el email de una ficha y el teléfono de otra', r.fuente, r.fila_origen_id);
        n_fusiones := n_fusiones + 1; rev := true;
      end if;

    elsif coalesce(v_tarjeta, v_tel) is not null then
      destino := coalesce(v_tarjeta, v_tel);
      if r.email is not null and exists
         (select 1 from lector_email e join v_raiz x on x.lector_id = e.lector_id where x.raiz = destino) then
        -- Pasada 3: mismo teléfono, pero la ficha ya tiene otro email
        pas := 3; met := 'telefono_con_email_distinto'; punt := 0.7; rev := true;
      else
        -- Pasada 2: tarjeta o teléfono (la fila no trae email, o la ficha aún no tiene)
        pas := 2; met := case when v_tarjeta is not null then 'tarjeta' else 'telefono' end; punt := 1.0;
      end if;
      if v_tarjeta is not null and v_tel is not null and v_tel <> v_tarjeta then
        perform fusionar(v_tel, v_tarjeta, 3::smallint,
          'la fila trae la tarjeta de una ficha y el teléfono de otra', r.fuente, r.fila_origen_id);
        n_fusiones := n_fusiones + 1; rev := true;
      end if;

    else
      -- Ninguna clave coincide: ficha nueva
      insert into lector (nombre, nombre_norm) values (r.nombre, r.nombre_norm)
      returning lector_id into destino;
      if r.nombre_norm is not null and exists
         (select 1 from lector where nombre_norm = r.nombre_norm and merged_into is null and lector_id <> destino) then
        -- Pasada 4: mismo nombre y nada más en común -> NO se une, se pone en cola
        pas := 4; met := 'nombre_sin_dato_comun'; punt := 0.3;
        insert into cola_revision (fuente, fila_origen_id, lector_nuevo, lector_candidato, motivo)
        select r.fuente, r.fila_origen_id, destino, l.lector_id,
               'mismo nombre normalizado, ningún email, teléfono ni tarjeta en común'
        from lector l
        where l.nombre_norm = r.nombre_norm and l.merged_into is null and l.lector_id <> destino
        on conflict do nothing;
        n_cola := n_cola + 1;
      else
        -- Pasada 5: nada coincide
        pas := 5; met := 'nueva'; punt := null;
      end if;
    end if;

    -- Guardar las claves de la fila en la ficha (una clave pertenece a una sola ficha)
    if r.email    is not null then insert into lector_email    values (r.email, destino, false) on conflict do nothing; end if;
    if r.telefono is not null then insert into lector_telefono values (r.telefono, destino, false) on conflict do nothing; end if;
    if r.tarjeta  is not null then insert into lector_tarjeta  values (r.tarjeta, destino) on conflict do nothing; end if;
    update lector set nombre = coalesce(nombre, r.nombre), nombre_norm = coalesce(nombre_norm, r.nombre_norm)
      where lector_id = destino and (nombre is null or nombre_norm is null);

    insert into enlace_fuente (lector_id, fuente, fila_origen_id, pasada, metodo, puntuacion, revisar)
    values (destino, r.fuente, r.fila_origen_id, pas, met, punt, rev);
    n_pasada[pas] := n_pasada[pas] + 1;
  end loop;

  select construir_interacciones() into n_inter;
  select construir_consentimientos() into n_consent;

  return jsonb_build_object(
    'filas_procesadas', n_filas,
    'pasada_1_email', n_pasada[1],
    'pasada_2_tarjeta_o_telefono', n_pasada[2],
    'pasada_3_telefono_email_distinto', n_pasada[3],
    'pasada_4_cola_revision', n_pasada[4],
    'pasada_5_nuevas', n_pasada[5],
    'fusiones_de_fichas', n_fusiones,
    'sin_identificar', n_sin_id,
    'interacciones_nuevas', n_inter,
    'consentimientos_nuevos', n_consent);
end $$;

-- Lo que pasa, a partir de las filas ya enlazadas. Idempotente: on conflict.
create function construir_interacciones() returns int
language plpgsql set search_path = public as $$
declare n int; total int := 0;
begin
  insert into interaccion (lector_id, fecha, tipo, fuente, fila_origen_id)
  select e.lector_id, parse_momento(a.fecha_alta), 'alta_web', 'web_alta', a.cuenta_id
  from enlace_fuente e join src_web_alta a on e.fuente = 'web_alta' and e.fila_origen_id = a.cuenta_id
  where parse_momento(a.fecha_alta) is not null
  on conflict do nothing;
  get diagnostics n = row_count; total := total + n;

  insert into interaccion (lector_id, fecha, tipo, transaccion_id, isbn, importe_eur, fuente, fila_origen_id)
  select e.lector_id, parse_momento(p.fecha), 'compra_web', p.pedido_id,
         (select isbn from libro where isbn = btrim(p.isbn)), parse_importe(p.importe),
         'web_pedido', p.linea_id
  from enlace_fuente e join src_web_pedido p on e.fuente = 'web_pedido' and e.fila_origen_id = p.linea_id
  where parse_momento(p.fecha) is not null
  on conflict do nothing;
  get diagnostics n = row_count; total := total + n;

  insert into interaccion (lector_id, fecha, tipo, transaccion_id, isbn, importe_eur, fuente, fila_origen_id)
  select e.lector_id, parse_momento(t.fecha), 'compra_tienda', t.ticket_id,
         (select isbn from libro where isbn = btrim(t.isbn)), parse_importe(t.importe),
         'tpv_ticket', t.linea_id
  from enlace_fuente e join src_tpv_ticket t on e.fuente = 'tpv_ticket' and e.fila_origen_id = t.linea_id
  where parse_momento(t.fecha) is not null
  on conflict do nothing;
  get diagnostics n = row_count; total := total + n;

  -- Asistencia: una por persona y evento (las inscripciones duplicadas cuentan una vez).
  -- La fecha es la del evento, no la de la inscripción.
  insert into interaccion (lector_id, fecha, tipo, evento_id, fuente, fila_origen_id)
  select distinct on (raiz(e.lector_id), s.evento_id)
         e.lector_id, ev.fecha, 'asistencia_evento', ev.evento_id, 'evento_inscripcion', s.inscripcion_id
  from enlace_fuente e
  join src_evento_inscripcion s on e.fuente = 'evento_inscripcion' and e.fila_origen_id = s.inscripcion_id
  join evento ev on ev.evento_id = btrim(s.evento_id)
  where parse_si_no(s.asistio)
    and not exists (select 1 from interaccion i join v_raiz x on x.lector_id = i.lector_id
                    where i.tipo = 'asistencia_evento' and i.evento_id = ev.evento_id
                      and x.raiz = raiz(e.lector_id))
  order by raiz(e.lector_id), s.evento_id, s.inscripcion_id
  on conflict do nothing;
  get diagnostics n = row_count; total := total + n;

  return total;
end $$;

-- Permisos, a partir de las filas ya enlazadas. Solo se registra un "sí"
-- explícito: no marcar la casilla no es retirar un permiso anterior.
--   Alta web con boletín  -> email
--   Inscripción con avisos -> sms (el formulario de eventos pide el móvil)
create function construir_consentimientos() returns int
language plpgsql set search_path = public as $$
declare n int; total int := 0;
begin
  insert into consentimiento (lector_id, canal, estado, origen, fecha, fuente, fila_origen_id)
  select e.lector_id, 'email', 'otorgado', 'web', parse_momento(a.fecha_alta)::date, 'web_alta', a.cuenta_id
  from enlace_fuente e join src_web_alta a on e.fuente = 'web_alta' and e.fila_origen_id = a.cuenta_id
  where parse_si_no(a.acepta_boletin) and parse_momento(a.fecha_alta) is not null
  on conflict do nothing;
  get diagnostics n = row_count; total := total + n;

  insert into consentimiento (lector_id, canal, estado, origen, fecha, fuente, fila_origen_id)
  select e.lector_id, 'sms', 'otorgado', 'evento',
         coalesce(parse_momento(s.fecha_inscripcion), ev.fecha)::date, 'evento_inscripcion', s.inscripcion_id
  from enlace_fuente e
  join src_evento_inscripcion s on e.fuente = 'evento_inscripcion' and e.fila_origen_id = s.inscripcion_id
  left join evento ev on ev.evento_id = btrim(s.evento_id)
  where parse_si_no(s.acepta_avisos) and coalesce(parse_momento(s.fecha_inscripcion), ev.fecha) is not null
  on conflict do nothing;
  get diagnostics n = row_count; total := total + n;

  return total;
end $$;

-- La resolución escribe: solo puede lanzarla el administrador, nunca la web.
revoke execute on function resolver(), construir_interacciones(), construir_consentimientos(),
  fusionar(bigint, bigint, smallint, text, text, text) from public, anon, authenticated;
grant select on v_fila_fuente to anon, authenticated;
