// =====================================================================
// Comprueba, desde fuera y con la clave PÚBLICA (la misma que usa la web):
//  1. que lo que hay en Supabase coincide con la base de pruebas local
//     (mismo SQL, mismos CSV): etapas, canales, pasadas, interacciones...
//  2. que la clave pública NO puede escribir datos ni lanzar la resolución.
//
// Uso: npm run verificar-supabase   (lee .env.local)
// Sale con código 0 si todo cuadra y 1 si algo no.
// =====================================================================
import { baseConDatos, filas } from "../tests/db.mjs";

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!URL_BASE || !CLAVE) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local");
const CABECERAS = { apikey: CLAVE, "Content-Type": "application/json" };

const pedir = (ruta, opciones = {}) =>
  fetch(`${URL_BASE}/rest/v1/${ruta}`, { ...opciones, headers: { ...CABECERAS, ...opciones.headers } });

async function todas(ruta) {
  const salida = [];
  for (let desde = 0; ; desde += 1000) {
    const r = await pedir(ruta, { headers: { Range: `${desde}-${desde + 999}` } });
    if (!r.ok) throw new Error(`${ruta}: ${r.status} ${await r.text()}`);
    const trozo = await r.json();
    salida.push(...trozo);
    if (trozo.length < 1000) return salida;
  }
}
const contar = (lista, campo) =>
  lista.reduce((acc, f) => { const k = String(f[campo] ?? "—"); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {});

// 1 · Mismos resultados que en local
const local = await baseConDatos();
await local.query("select resolver()");

const COMPARAR = [
  ["filas de origen: web altas", "src_web_alta", "cuenta_id", true],
  ["filas de origen: web pedidos", "src_web_pedido", "linea_id", true],
  ["filas de origen: caja", "src_tpv_ticket", "linea_id", true],
  ["filas de origen: eventos", "src_evento_inscripcion", "inscripcion_id", true],
  ["fichas por etapa", "v_lector", "etapa"],
  ["fichas por canal de contacto", "v_lector", "canal_contacto"],
  ["fichas marcadas para revisar", "v_lector", "revisar"],
  ["filas enlazadas por pasada", "enlace_fuente", "pasada"],
  ["interacciones por tipo", "interaccion", "tipo"],
  ["fusiones por pasada", "fusion", "pasada"],
  ["audiencia base por etapa", "v_audiencia_base", "etapa"],
];

let todoBien = true;
for (const [nombre, tabla, campo, soloTotal] of COMPARAR) {
  const remoto = await todas(`${tabla}?select=${campo}`);
  const enLocal = await filas(local, `select ${campo} from ${tabla}`);
  const a = soloTotal ? { total: remoto.length } : contar(remoto, campo);
  const b = soloTotal ? { total: enLocal.length } : contar(enLocal, campo);
  const claves = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  const ok = claves.every((k) => a[k] === b[k]);
  todoBien &&= ok;
  console.log(`${ok ? "OK      " : "DISTINTO"} ${nombre}: ` + claves.map((k) => `${k}=${a[k] ?? 0}${ok ? "" : `/${b[k] ?? 0}`}`).join("  "));
}

// 2 · La clave pública no escribe ni resuelve
const intentoEscribir = await pedir("src_web_alta", {
  method: "POST", headers: { Prefer: "return=minimal" },
  body: JSON.stringify({ cuenta_id: "PRUEBA-NO-DEBE-ENTRAR", email: "", nombre: "", telefono: "", fecha_alta: "", acepta_boletin: "" }),
});
const intentoResolver = await pedir("rpc/resolver", { method: "POST", body: "{}" });
const bloqueado = (r) => r.status >= 400;
console.log(`${bloqueado(intentoEscribir) ? "OK      " : "FALLO   "} la clave pública no puede insertar en las fuentes (HTTP ${intentoEscribir.status})`);
console.log(`${bloqueado(intentoResolver) ? "OK      " : "FALLO   "} la clave pública no puede lanzar resolver() (HTTP ${intentoResolver.status})`);
todoBien &&= bloqueado(intentoEscribir) && bloqueado(intentoResolver);

console.log(todoBien ? "\nTodo cuadra: Supabase = base de pruebas, y la web no puede escribir." : "\nHAY DIFERENCIAS O FALLOS.");
process.exit(todoBien ? 0 : 1);
