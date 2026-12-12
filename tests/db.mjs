// Crea una base de datos Postgres EN MEMORIA (PGlite) con el mismo esquema y
// las mismas funciones que Supabase, para probar sin tocar la base real.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { generarSeed } from "../scripts/csv-a-sql.mjs";

export const MIGRACIONES = [
  "supabase/schema.sql",
  "supabase/migrations/0002_identidad.sql",
  "supabase/migrations/0003_normalizacion.sql",
  "supabase/migrations/0004_resolucion.sql",
  "supabase/migrations/0005_permisos_carga.sql",
  "supabase/migrations/0006_quitar_permiso_servicio.sql",
  "supabase/migrations/0007_segmentos_calidad.sql",
  "supabase/migrations/0008_textos_ingles.sql",
];

export async function baseVacia() {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role;"); // existen en Supabase
  for (const m of MIGRACIONES) await db.exec(readFileSync(m, "utf8"));
  return db;
}

export async function baseConDatos() {
  const db = await baseVacia();
  for (const { sql } of generarSeed()) await db.exec(sql);
  return db;
}

export const filas = async (db, sql, params) => (await db.query(sql, params)).rows;
export const uno = async (db, sql, params) => (await filas(db, sql, params))[0];
