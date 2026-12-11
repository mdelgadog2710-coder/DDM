// =====================================================================
// Informe de la resolución de identidad, comparada con la VERDAD.
// Monta la base en memoria (PGlite) con el mismo esquema y los mismos datos
// que Supabase, ejecuta resolver() y escribe data/informe-resolucion.md.
// Las cifras de resolver() deben coincidir con las de Supabase: si no, algo
// se ha cargado distinto.
//
// Uso: node scripts/informe-resolucion.mjs
// =====================================================================
import { readFileSync, writeFileSync } from "node:fs";
import { baseConDatos, filas, uno } from "../tests/db.mjs";

const verdad = JSON.parse(readFileSync("data/verdad.json", "utf8"));
const db = await baseConDatos();
const r = (await uno(db, "select resolver() as r")).r;

const enlaces = await filas(db, "select e.fuente, e.fila_origen_id, x.raiz::int as raiz from enlace_fuente e join v_raiz x on x.lector_id = e.lector_id");
const porRaiz = new Map(), porPersona = new Map(), fuentesPorPersonaRaiz = new Map();
for (const e of enlaces) {
  const p = verdad.filas[`${e.fuente}:${e.fila_origen_id}`].persona;
  (porRaiz.get(e.raiz) ?? porRaiz.set(e.raiz, new Set()).get(e.raiz)).add(p);
  (porPersona.get(p) ?? porPersona.set(p, new Set()).get(p)).add(e.raiz);
  const m = fuentesPorPersonaRaiz.get(p) ?? fuentesPorPersonaRaiz.set(p, new Map()).get(p);
  (m.get(e.raiz) ?? m.set(e.raiz, new Set()).get(e.raiz)).add(e.fuente);
}
// ¿Entre qué fuentes quedan partidas las personas?
const NOMBRE_FUENTE = { web_alta: "alta web", web_pedido: "pedidos web", tpv_ticket: "caja", evento_inscripcion: "eventos" };
const cortes = {};
for (const [, m] of fuentesPorPersonaRaiz) {
  if (m.size < 2) continue;
  const k = [...m.values()].map((s) => [...s].map((f) => NOMBRE_FUENTE[f]).sort().join(" + ")).sort().join("  ‖  ");
  cortes[k] = (cortes[k] ?? 0) + 1;
}
const tiendaWeb = Object.entries(cortes).filter(([k]) => k.includes("caja") && k.includes("web")).reduce((a, [, n]) => a + n, 0);
const fichas = porRaiz.size;
const personas = porPersona.size;
const enUna = [...porPersona.values()].filter((s) => s.size === 1).length;
const partidas = personas - enUna;
const mezcladas = [...porRaiz.values()].filter((s) => s.size > 1).length;

// Cola de revisión: ¿cuántas parejas son de verdad la misma persona?
const cola = await filas(db, `select distinct raiz(lector_nuevo)::int a, raiz(lector_candidato)::int b from cola_revision`);
let colaMisma = 0;
for (const { a, b } of cola) {
  const pa = porRaiz.get(a), pb = porRaiz.get(b);
  if (pa && pb && [...pa].some((p) => pb.has(p))) colaMisma++;
}
const etapas = await filas(db, "select etapa, count(*)::int n from v_lector group by etapa order by n desc");
const total = (await uno(db, "select count(*)::int n from v_lector")).n;
const fusiones = await filas(db, "select motivo, count(*)::int n from fusion group by motivo order by n desc");

const md = `# Informe de resolución de identidad

Generado por \`scripts/informe-resolucion.mjs\` sobre los datos de \`data/\`
(semilla ${verdad.generado_con_semilla}, fecha de referencia ${verdad.fecha_referencia}).

## Lo que hace la regla (salida de \`resolver()\`)

De **${r.filas_procesadas}** filas identificables de las cuatro fuentes:

| Pasada | Regla | Filas |
|---|---|---|
| 1 | Mismo email | ${r.pasada_1_email} |
| 2 | Misma tarjeta o mismo teléfono | ${r.pasada_2_tarjeta_o_telefono} |
| 3 | Mismo teléfono, email distinto (se une y se marca) | ${r.pasada_3_telefono_email_distinto} |
| 4 | Solo coincide el nombre (NO se une; a la cola) | ${r.pasada_4_cola_revision} |
| 5 | Nada coincide (ficha nueva) | ${r.pasada_5_nuevas} |
| — | Sin email, teléfono ni tarjeta válidos (sin resolver) | ${r.sin_identificar} |

Además, **${r.fusiones_de_fichas}** fusiones de fichas que ya existían (todas marcadas para revisar):

${fusiones.map((f) => `- ${f.motivo}: ${f.n}`).join("\n")}

Resultado: **${fichas}** fichas de lector a partir de ${r.filas_procesadas} filas.

## Comparado con la verdad

| Medida | Valor |
|---|---|
| Personas reales visibles en las fuentes | ${personas} |
| Fichas creadas | ${fichas} |
| Personas en una sola ficha | ${enUna} (${((100 * enUna) / personas).toFixed(1)} %) |
| Personas partidas en varias fichas (sin ningún dato en común que las una) | ${partidas} |
| Fichas que mezclan a dos personas distintas | ${mezcladas} |
| Parejas en la cola de revisión | ${cola.length} |
| ...de ellas, la misma persona de verdad | ${colaMisma} |
| ...de ellas, personas distintas (homónimos) | ${cola.length - colaMisma} |

Lectura:
- Las fichas mezcladas son las trampas de teléfono y email compartidos.
  Las de teléfono quedan marcadas; las de email no se pueden detectar con esta regla.
- De las ${partidas} personas partidas, **${tiendaWeb}** tienen la parte de tienda
  (tarjeta) y la parte web (email) en fichas distintas: nunca dieron el mismo
  teléfono en los dos sitios. **No es un fallo de la regla, es falta de datos**:
  nada permite unirlas sin adivinar. La cola de revisión recoge las que
  coinciden en nombre. Acción de negocio: pedir el móvil en el alta web.

Cómo quedan partidas (cada lado de ‖ es una ficha distinta):

| Fichas | Personas |
|---|---|
${Object.entries(cortes).sort((a, b) => b[1] - a[1]).map(([k, n]) => `| ${k} | ${n} |`).join("\n")}

## Etapas (de ${total} fichas activas)

| Etapa | Fichas |
|---|---|
${etapas.map((e) => `| ${e.etapa} | ${e.n} |`).join("\n")}
`;
writeFileSync("data/informe-resolucion.md", md);
console.log(md);
console.log(JSON.stringify(r));
