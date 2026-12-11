-- =====================================================================
-- 0003 · Normalización (fase 5 de la guía)
--
-- Funciones puras: misma entrada -> misma salida, no tocan ninguna tabla.
-- Regla de oro: si un valor no se puede interpretar con seguridad, devuelven
-- NULL. Nunca "adivinan" ni corrigen en silencio. Los datos de origen no se
-- modifican: se limpian al pasar al registro del lector.
-- Pruebas: tests/normalizacion.test.mjs
-- =====================================================================

-- Email: quitar espacios y pasar a minúsculas. Debe tener forma algo@dominio.ext
-- Decisión: NO se quitan puntos ni "+etiquetas" (no se asume que dos
-- direcciones distintas sean el mismo buzón).
create function norm_email(t text) returns text
language sql immutable set search_path = public as $$
  select case
    when lower(btrim(t)) ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'
    then lower(btrim(t))
  end
$$;

-- Teléfono español: quitar espacios, guiones, puntos y paréntesis; quitar el
-- prefijo +34 / 0034 / 34. Debe quedar un número de 9 cifras que empiece por
-- 6, 7, 8 o 9. Se devuelve siempre como +34XXXXXXXXX.
create function norm_telefono(t text) returns text
language plpgsql immutable set search_path = public as $$
declare x text;
begin
  if t is null then return null; end if;
  x := regexp_replace(t, '[\s\-\.\(\)]', '', 'g');
  if x ~ '^\+34' then x := substr(x, 4);
  elsif x ~ '^0034' then x := substr(x, 5);
  elsif x ~ '^34[0-9]{9}$' then x := substr(x, 3);
  end if;
  if x ~ '^[6789][0-9]{8}$' then return '+34' || x; end if;
  return null;
end $$;

-- Nombre, solo para COMPARAR (se muestra siempre el original):
-- quitar tildes, minúsculas, "Mª" -> "maria", quitar signos, un solo espacio.
-- Si contiene cifras (un teléfono escrito en el campo nombre) -> NULL.
create function norm_nombre(t text) returns text
language plpgsql immutable set search_path = public as $$
declare x text;
begin
  if t is null or t ~ '[0-9]' then return null; end if;
  x := translate(t, 'ÁÉÍÓÚÀÈÌÒÙÄËÏÖÜÂÊÎÔÛÑÇáéíóúàèìòùäëïöüâêîôûñç',
                    'AEIOUAEIOUAEIOUAEIOUNCaeiouaeiouaeiouaeiounc');
  x := lower(x);
  x := regexp_replace(x, '\mm\.?ª', 'maria', 'g');
  x := regexp_replace(x, '[^a-z ]', ' ', 'g');
  x := btrim(regexp_replace(x, '\s+', ' ', 'g'));
  if length(x) < 3 or position(' ' in x) = 0 then return null; end if;  -- hace falta nombre y apellido
  return x;
end $$;

-- Fecha y hora: acepta yyyy-mm-dd, yyyy-mm-dd hh:mm y dd/mm/yyyy.
-- Hora local de Madrid. Una fecha imposible (31/02) -> NULL.
create function parse_momento(t text) returns timestamptz
language plpgsql immutable set search_path = public as $$
declare s text := btrim(t); y int; m int; d int; h int := 0; mi int := 0;
begin
  if s is null then return null; end if;
  if s ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}( [0-9]{2}:[0-9]{2})?$' then
    y := substr(s, 1, 4)::int; m := substr(s, 6, 2)::int; d := substr(s, 9, 2)::int;
    if length(s) > 10 then h := substr(s, 12, 2)::int; mi := substr(s, 15, 2)::int; end if;
  elsif s ~ '^[0-9]{2}/[0-9]{2}/[0-9]{4}$' then
    d := substr(s, 1, 2)::int; m := substr(s, 4, 2)::int; y := substr(s, 7, 4)::int;
  else
    return null;
  end if;
  return make_timestamptz(y, m, d, h, mi, 0, 'Europe/Madrid');
exception when others then
  return null;
end $$;

-- Importe en euros: acepta coma o punto decimal, hasta 2 decimales.
create function parse_importe(t text) returns numeric
language sql immutable set search_path = public as $$
  select case
    when replace(btrim(t), ',', '.') ~ '^[0-9]{1,5}(\.[0-9]{1,2})?$'
    then replace(btrim(t), ',', '.')::numeric
  end
$$;

-- Sí / no: cualquier otra cosa (incluido vacío) -> NULL, no "no".
create function parse_si_no(t text) returns boolean
language sql immutable set search_path = public as $$
  select case lower(btrim(t))
    when 'si' then true when 'sí' then true when 's' then true
    when 'true' then true when '1' then true
    when 'no' then false when 'n' then false
    when 'false' then false when '0' then false
  end
$$;
