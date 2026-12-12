-- =====================================================================
-- 0008 · Labels shown on screen, in English
-- Same six calculations as 0007: only the visible text of v_calidad changes
-- (indicator, unit and explanation). Table and column names stay as they are.
-- =====================================================================
create or replace view v_calidad with (security_invoker = true) as
with p as (select * from v_lector),
filas as (
  select count(*) as identificables,
         count(*) filter (where exists (select 1 from enlace_fuente e
                                        where e.fuente = f.fuente and e.fila_origen_id = f.fila_origen_id)) as enlazadas
  from v_fila_fuente f
)
select 1 as orden, 'People with a usable email' as indicador,
       (select count(*) from p where email is not null) as valor,
       (select count(*) from p) as denominador, 'people' as unidad,
       'Ceiling for any email audience: an email that fails validation does not count.' as explicacion
union all
select 2, 'People with contact consent',
       (select count(*) from p where canal_contacto is not null), (select count(*) from p), 'people',
       'The legal ceiling: only they can enter an audience (email or SMS, with the matching contact detail).'
union all
select 3, 'Rows recognised as someone already known (duplicates merged)',
       (select count(*) from enlace_fuente where pasada in (1, 2, 3)), (select enlazadas from filas), 'linked rows',
       'Rows that, without the CRM, would have been a "new" person. In addition, ' ||
       (select count(*) from fusion) || ' records were merged into another.'
union all
select 4, 'Unresolved source rows',
       (select identificables - enlazadas from filas), (select identificables from filas), 'identifiable rows',
       'No valid email, mobile or member card: they cannot be attributed to anyone. Separately, till sales without a card are anonymous.'
union all
select 5, 'People with no interaction in 24 months',
       (select count(*) from p where ultima_interaccion is null or ultima_interaccion < (hoy() - interval '24 months')::date),
       (select count(*) from p), 'people',
       'Stale records: no purchase, no event and no sign-up in two years.'
union all
select 6, 'People who cannot be contacted on any channel',
       (select count(*) from p where canal_contacto is null), (select count(*) from p), 'people',
       'Stored but unusable: no consent, or consent on a channel for which we have no contact detail.';

-- Same whitelist validation as 0007; only the error messages are now in English.
create or replace function condicion_segmento(def jsonb) returns text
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
    raise exception 'The definition must be {"reglas": [...]}';
  end if;
  if jsonb_array_length(def->'reglas') > 10 then
    raise exception 'At most 10 rules';
  end if;
  for r in select * from jsonb_array_elements(def->'reglas') loop
    campo := r->>'campo'; op := r->>'op'; v := r->'valor';
    if campo = any(numericos) then
      if op not in ('>=', '<=', '=') or jsonb_typeof(v) is distinct from 'number' then
        raise exception 'Invalid rule for %: %', campo, r;
      end if;
      partes := partes || format('%I %s %L::numeric', campo, op, v #>> '{}');
    elsif campo = any(listas) then
      if op not in ('en', 'no_en') or jsonb_typeof(v) is distinct from 'array' or jsonb_array_length(v) = 0 then
        raise exception 'Invalid rule for %: %', campo, r;
      end if;
      partes := partes || format('%s(%I in (select jsonb_array_elements_text(%L::jsonb)))',
                                 case op when 'en' then '' else 'not ' end, campo, v::text);
    elsif campo = any(booleanos) then
      if op <> '=' or jsonb_typeof(v) is distinct from 'boolean' then
        raise exception 'Invalid rule for %: %', campo, r;
      end if;
      partes := partes || format('%I = %L::boolean', campo, v #>> '{}');
    else
      raise exception 'Field not allowed: %', coalesce(campo, '(empty)');
    end if;
  end loop;
  return array_to_string(partes, ' and ');
end $$;
