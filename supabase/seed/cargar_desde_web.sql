-- =====================================================================
-- Carga de los datos INVENTADOS en Supabase, sin claves secretas.
--
-- Lo ejecuta el administrador (editor SQL de Supabase o la herramienta MCP).
-- La base de datos descarga los CSV que publica la propia web
-- (https://ddm-six.vercel.app/datos/*.csv, copia exacta de data/*.csv),
-- los inserta tal cual, como texto, y lanza la resolución de identidad.
--
-- - Se puede repetir: las filas que ya existen se ignoran ("on conflict do
--   nothing") y resolver() solo procesa las filas sin ficha.
-- - La extensión "http" se instala solo para la carga y se quita al final,
--   para que la base no conserve la capacidad de hacer peticiones a internet.
-- - Comprobación independiente: npm run verificar-supabase compara lo que hay
--   en Supabase con la base de pruebas local (mismo SQL, mismos CSV).
-- =====================================================================
create extension if not exists http with schema extensions;
set timezone = 'Europe/Madrid';  -- las horas de los CSV son hora de Madrid

-- Lee un CSV de la web y devuelve cada fila como {"columna": "valor"}.
-- Solo admite comillas dobles para campos con comas (p. ej. "9,06").
-- vacio_a_null: en tablas con tipos (libro, evento) un campo vacío es NULL;
-- en las tablas de origen se guarda la cadena vacía, sin "limpiar" nada.
create or replace function pg_temp.leer_csv(url text, vacio_a_null boolean) returns setof jsonb
language plpgsql as $$
declare
  resp extensions.http_response; lineas text[]; cab text[]; campos text[];
  obj jsonb; v text;
begin
  resp := extensions.http_get(url);
  if resp.status <> 200 then
    raise exception 'No se pudo descargar % (HTTP %)', url, resp.status;
  end if;
  lineas := string_to_array(replace(resp.content, E'\r', ''), E'\n');
  cab := string_to_array(lineas[1], ',');
  for i in 2 .. coalesce(array_length(lineas, 1), 1) loop
    continue when lineas[i] = '';
    -- separar por comas que no estén dentro de comillas
    campos := regexp_split_to_array(lineas[i], ',(?=(?:[^"]*"[^"]*")*[^"]*$)');
    if array_length(campos, 1) <> array_length(cab, 1) then
      raise exception '% línea %: % campos, se esperaban %', url, i, array_length(campos, 1), array_length(cab, 1);
    end if;
    obj := '{}';
    for j in 1 .. array_length(cab, 1) loop
      v := replace(regexp_replace(campos[j], '^"(.*)"$', '\1'), '""', '"');
      obj := obj || jsonb_build_object(cab[j], case when vacio_a_null then nullif(v, '') else v end);
    end loop;
    return next obj;
  end loop;
end $$;

insert into libro (isbn, titulo, autor, genero, saga, tomo, fecha_publicacion)
select r.isbn, r.titulo, r.autor, r.genero, r.saga, r.tomo, r.fecha_publicacion
from pg_temp.leer_csv('https://ddm-six.vercel.app/datos/libros.csv', true) j,
     jsonb_populate_record(null::libro, j) r
on conflict do nothing;

insert into evento (evento_id, tipo, titulo, autor, fecha)
select r.evento_id, r.tipo, r.titulo, r.autor, r.fecha
from pg_temp.leer_csv('https://ddm-six.vercel.app/datos/eventos.csv', true) j,
     jsonb_populate_record(null::evento, j) r
on conflict do nothing;

insert into src_web_alta (cuenta_id, email, nombre, telefono, fecha_alta, acepta_boletin)
select r.cuenta_id, r.email, r.nombre, r.telefono, r.fecha_alta, r.acepta_boletin
from pg_temp.leer_csv('https://ddm-six.vercel.app/datos/web_altas.csv', false) j,
     jsonb_populate_record(null::src_web_alta, j) r
on conflict do nothing;

insert into src_web_pedido (linea_id, pedido_id, email, fecha, isbn, importe, es_regalo)
select r.linea_id, r.pedido_id, r.email, r.fecha, r.isbn, r.importe, r.es_regalo
from pg_temp.leer_csv('https://ddm-six.vercel.app/datos/web_pedidos.csv', false) j,
     jsonb_populate_record(null::src_web_pedido, j) r
on conflict do nothing;

insert into src_tpv_ticket (linea_id, ticket_id, num_tarjeta, nombre_titular, telefono_titular, fecha, isbn, importe)
select r.linea_id, r.ticket_id, r.num_tarjeta, r.nombre_titular, r.telefono_titular, r.fecha, r.isbn, r.importe
from pg_temp.leer_csv('https://ddm-six.vercel.app/datos/tpv_tickets.csv', false) j,
     jsonb_populate_record(null::src_tpv_ticket, j) r
on conflict do nothing;

insert into src_evento_inscripcion (inscripcion_id, evento_id, nombre, telefono, email, fecha_inscripcion, asistio, acepta_avisos)
select r.inscripcion_id, r.evento_id, r.nombre, r.telefono, r.email, r.fecha_inscripcion, r.asistio, r.acepta_avisos
from pg_temp.leer_csv('https://ddm-six.vercel.app/datos/eventos_inscripciones.csv', false) j,
     jsonb_populate_record(null::src_evento_inscripcion, j) r
on conflict do nothing;

reset timezone;
drop extension http;

-- Resolución de identidad: devuelve el recuento por pasada
select resolver() as resultado;
