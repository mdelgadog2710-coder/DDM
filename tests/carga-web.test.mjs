// El cargador supabase/seed/cargar_desde_web.sql debe dejar EXACTAMENTE las mismas
// filas que los seeds generados (supabase/seed/0*.sql). Aquí se simula la descarga
// web: http_get devuelve el CSV de public/datos/ en lugar de ir a internet.
import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { baseVacia, baseConDatos, filas } from "./db.mjs";

const TABLAS = ["libro", "evento", "src_web_alta", "src_web_pedido", "src_tpv_ticket", "src_evento_inscripcion"];
const volcado = async (db, t) =>
  (await filas(db, `select to_jsonb(x) - 'cargado_en' as f from ${t} x`)).map((r) => JSON.stringify(r.f)).sort();

it("la carga desde la web deja las mismas filas que el seed, y repetirla no duplica", { timeout: 60000 }, async () => {
  const db = await baseVacia();
  await db.exec(`
    create schema extensions;
    create type extensions.http_response as (status int, content text);
    create table pg_temp_csv (url text primary key, content text);
    create function extensions.http_get(u text) returns extensions.http_response
      language sql as $$ select 200, content from pg_temp_csv where url = u $$;`);
  for (const f of ["libros", "eventos", "web_altas", "web_pedidos", "tpv_tickets", "eventos_inscripciones"])
    await db.query("insert into pg_temp_csv values ($1, $2)", [
      `https://ddm-six.vercel.app/datos/${f}.csv`, readFileSync(`public/datos/${f}.csv`, "utf8")]);
  const script = readFileSync("supabase/seed/cargar_desde_web.sql", "utf8")
    .replace(/create extension[^;]*;/, "").replace(/drop extension[^;]*;/, "");
  await db.exec(script);
  await db.exec(script); // segunda vez: no debe cambiar nada

  const referencia = await baseConDatos();
  for (const t of TABLAS) expect(await volcado(db, t), t).toEqual(await volcado(referencia, t));
});

it("public/datos es copia exacta de data/", () => {
  for (const f of ["libros", "eventos", "web_altas", "web_pedidos", "tpv_tickets", "eventos_inscripciones"])
    expect(readFileSync(`public/datos/${f}.csv`, "utf8")).toBe(readFileSync(`data/${f}.csv`, "utf8"));
});
