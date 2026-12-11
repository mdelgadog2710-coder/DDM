// =====================================================================
// Convierte los CSV de data/ en sentencias INSERT (supabase/seed/*.sql).
//
// Los valores se cargan TAL CUAL vienen en el CSV, como texto: la limpieza
// ocurre después, en la base de datos (supabase/migrations/0003).
// Así cualquiera puede ver exactamente qué llegó y cómo se cargó.
//
// Uso: node scripts/csv-a-sql.mjs
// =====================================================================
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

export function leerCsv(ruta) {
  const texto = readFileSync(ruta, "utf8");
  const filas = [];
  let fila = [], campo = "", comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  const [cab, ...resto] = filas;
  return resto.map((f) => Object.fromEntries(cab.map((c, i) => [c, f[i] ?? ""])));
}

const lit = (v) => (v === "" || v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);

export function insertSql(tabla, filas, columnas, tam = 500) {
  const trozos = [];
  for (let i = 0; i < filas.length; i += tam) {
    const valores = filas.slice(i, i + tam).map((f) => `(${columnas.map((c) => lit(f[c])).join(", ")})`).join(",\n");
    trozos.push(`insert into ${tabla} (${columnas.join(", ")}) values\n${valores}\non conflict do nothing;`);
  }
  return trozos.join("\n\n") + "\n";
}

export const CARGAS = [
  // Catálogo y eventos: datos de referencia (los tipos los valida la tabla)
  { csv: "data/libros.csv", tabla: "libro", cols: ["isbn", "titulo", "autor", "genero", "saga", "tomo", "fecha_publicacion"] },
  { csv: "data/eventos.csv", tabla: "evento", cols: ["evento_id", "tipo", "titulo", "autor", "fecha"] },
  // Fuentes: todo texto, sin tocar
  { csv: "data/web_altas.csv", tabla: "src_web_alta", cols: ["cuenta_id", "email", "nombre", "telefono", "fecha_alta", "acepta_boletin"] },
  { csv: "data/web_pedidos.csv", tabla: "src_web_pedido", cols: ["linea_id", "pedido_id", "email", "fecha", "isbn", "importe", "es_regalo"] },
  { csv: "data/tpv_tickets.csv", tabla: "src_tpv_ticket", cols: ["linea_id", "ticket_id", "num_tarjeta", "nombre_titular", "telefono_titular", "fecha", "isbn", "importe"] },
  { csv: "data/eventos_inscripciones.csv", tabla: "src_evento_inscripcion", cols: ["inscripcion_id", "evento_id", "nombre", "telefono", "email", "fecha_inscripcion", "asistio", "acepta_avisos"] },
];

// Las fuentes guardan el texto tal cual: los campos vacíos del CSV se cargan como
// cadena vacía, no como NULL, para que la carga no "limpie" nada por su cuenta.
const litFuente = (v) => `'${String(v ?? "").replace(/'/g, "''")}'`;
export function insertFuenteSql(tabla, filas, columnas, tam = 500) {
  const trozos = [];
  for (let i = 0; i < filas.length; i += tam) {
    const valores = filas.slice(i, i + tam).map((f) => `(${columnas.map((c) => litFuente(f[c])).join(", ")})`).join(",\n");
    trozos.push(`insert into ${tabla} (${columnas.join(", ")}) values\n${valores}\non conflict do nothing;`);
  }
  return trozos.join("\n\n") + "\n";
}

export function generarSeed() {
  return CARGAS.map(({ csv, tabla, cols }) => {
    const filas = leerCsv(csv);
    let sql = tabla.startsWith("src_") ? insertFuenteSql(tabla, filas, cols) : insertSql(tabla, filas, cols);
    // Las horas de los eventos vienen sin zona ("2024-03-18 19:00"): son hora de Madrid.
    // Sin esto, Postgres las leería como UTC (una o dos horas de error).
    if (tabla === "evento") sql = "set timezone = 'Europe/Madrid';\n" + sql + "reset timezone;\n";
    return { tabla, filas: filas.length, sql };
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync("supabase/seed", { recursive: true });
  generarSeed().forEach(({ tabla, filas, sql }, i) => {
    const archivo = `supabase/seed/${String(i + 1).padStart(2, "0")}_${tabla}.sql`;
    writeFileSync(archivo, `-- Generado por scripts/csv-a-sql.mjs: ${filas} filas\n` + sql);
    console.log(`${archivo}: ${filas} filas`);
  });
}
