// Fase 6: la regla de identidad, comprobada contra la VERDAD (data/verdad.json),
// que dice a qué persona real pertenece cada fila. Ni la IA ni el autor deciden
// si el resultado es correcto: lo decide la comparación con ese archivo.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { baseConDatos, filas, uno } from "./db.mjs";

const verdad = JSON.parse(readFileSync("data/verdad.json", "utf8"));
const personaDe = (fuente, id) => verdad.filas[`${fuente}:${id}`]?.persona ?? null;
const trampas = (pref) => Object.entries(verdad.personas).filter(([, p]) => p.trampas.some((t) => t.startsWith(pref)));
const pareja = (p, pref) => p.trampas.find((t) => t.startsWith(pref))?.split(":")[1];

let db, primera, segunda;
let raizDeFila;        // "fuente:id" -> raíz
let personasPorRaiz;   // raíz -> Set(personas)
let raicesPorPersona;  // persona -> Set(raíces)

beforeAll(async () => {
  db = await baseConDatos();
  primera = (await uno(db, "select resolver() as r")).r;
  const enl = await filas(db, "select e.fuente, e.fila_origen_id, x.raiz from enlace_fuente e join v_raiz x on x.lector_id = e.lector_id");
  raizDeFila = new Map(); personasPorRaiz = new Map(); raicesPorPersona = new Map();
  for (const e of enl) {
    const raiz = Number(e.raiz);
    raizDeFila.set(`${e.fuente}:${e.fila_origen_id}`, raiz);
    const p = personaDe(e.fuente, e.fila_origen_id);
    if (!personasPorRaiz.has(raiz)) personasPorRaiz.set(raiz, new Set());
    personasPorRaiz.get(raiz).add(p);
    if (!raicesPorPersona.has(p)) raicesPorPersona.set(p, new Set());
    raicesPorPersona.get(p).add(raiz);
  }
  console.log("Resultado de resolver():", primera);
}, 120000);

describe("cobertura", () => {
  it("toda fila identificable queda enlazada; las demás se cuentan como sin identificar", async () => {
    const { total } = await uno(db, "select count(*)::int as total from v_fila_fuente");
    const { enlazadas } = await uno(db, "select count(*)::int as enlazadas from enlace_fuente");
    expect(enlazadas + primera.sin_identificar).toBe(total);
  });
  it("las filas sin identificar son exactamente las que la verdad marca como irrecuperables", () => {
    // Recuento independiente a partir de las etiquetas de la verdad:
    const pedidosRotos = Object.entries(verdad.filas).filter(([k, f]) => k.startsWith("web_pedido:") && f.etiquetas.includes("email_roto")).length;
    const inscIncompletas = Object.entries(verdad.filas).filter(([k, f]) => k.startsWith("evento_inscripcion:") && f.etiquetas.includes("telefono_incompleto")).length;
    const altasSinNada = Object.entries(verdad.filas).filter(([k, f]) => k.startsWith("web_alta:") && f.etiquetas.includes("email_roto")).length - 6; // 6 de ellas tienen teléfono (data/defectos.md)
    expect(primera.sin_identificar).toBe(pedidosRotos + inscIncompletas + altasSinNada);
  });
});

describe("precisión: ninguna ficha mezcla personas, salvo las trampas documentadas", () => {
  it("las únicas fichas con varias personas son parejas de teléfono o email compartido", () => {
    const mezcladas = [...personasPorRaiz.entries()].filter(([, s]) => s.size > 1);
    for (const [, s] of mezcladas) {
      const [a, b, ...resto] = [...s];
      expect(resto).toHaveLength(0);
      const pa = verdad.personas[a];
      const socias = [pareja(pa, "telefono_compartido_con"), pareja(pa, "email_compartido_con")];
      expect(socias).toContain(b);
    }
    console.log(`Fichas que mezclan dos personas: ${mezcladas.length} (todas son trampas de teléfono o email compartido)`);
  });
  it("teléfono compartido: la fusión errónea queda MARCADA para revisar", async () => {
    for (const [id, p] of trampas("telefono_compartido_con")) {
      const otra = pareja(p, "telefono_compartido_con");
      const comunes = [...raicesPorPersona.get(id)].filter((r) => raicesPorPersona.get(otra)?.has(r));
      for (const raiz of comunes) {
        const { revisar } = await uno(db, "select revisar from v_lector where lector_id = $1", [raiz]);
        expect(revisar).toBe(true);
      }
    }
  });
  it("email compartido: la regla las une sin marca (límite conocido de la pasada 1)", () => {
    let unidas = 0;
    for (const [id, p] of trampas("email_compartido_con")) {
      const otra = pareja(p, "email_compartido_con");
      if ([...raicesPorPersona.get(id)].some((r) => raicesPorPersona.get(otra)?.has(r))) unidas++;
    }
    expect(unidas).toBe(trampas("email_compartido_con").length);
  });
});

describe("las trampas de la misma persona", () => {
  it("dos emails con el mismo teléfono: una sola ficha, marcada (pasada 3)", async () => {
    for (const [id] of trampas("dos_emails_mismo_telefono")) {
      const raices = [...raicesPorPersona.get(id)];
      expect(raices).toHaveLength(1);
      const { revisar } = await uno(db, "select revisar from v_lector where lector_id = $1", [raices[0]]);
      expect(revisar).toBe(true);
    }
  });
  it("cambio de móvil: NO se unen; las dos fichas quedan en la cola de revisión (pasada 4)", async () => {
    for (const [id] of trampas("cambio_de_telefono")) {
      const raices = [...raicesPorPersona.get(id)];
      expect(raices.length).toBe(2);
      const { n } = await uno(db, `select count(*)::int as n from cola_revision c
        where (raiz(c.lector_nuevo), raiz(c.lector_candidato)) in (($1::bigint, $2::bigint), ($2::bigint, $1::bigint))`, raices);
      expect(n).toBeGreaterThan(0);
    }
  });
  it("homónimos: NO se unen; quedan en la cola de revisión (pasada 4)", async () => {
    for (const [id, p] of trampas("homonimo_de")) {
      const otra = pareja(p, "homonimo_de");
      const a = [...raicesPorPersona.get(id)], b = [...raicesPorPersona.get(otra)];
      expect(a.some((r) => b.includes(r))).toBe(false);
      const { n } = await uno(db, `select count(*)::int as n from cola_revision c
        where raiz(c.lector_nuevo) = any($1::bigint[]) and raiz(c.lector_candidato) = any($2::bigint[])
           or raiz(c.lector_nuevo) = any($2::bigint[]) and raiz(c.lector_candidato) = any($1::bigint[])`, [a, b]);
      expect(n).toBeGreaterThan(0);
    }
  });
});

describe("idempotencia", () => {
  it("ejecutar resolver() otra vez no crea fichas, enlaces, interacciones ni permisos", async () => {
    const antes = await uno(db, "select (select count(*) from lector)::int l, (select count(*) from enlace_fuente)::int e, (select count(*) from interaccion)::int i, (select count(*) from consentimiento)::int c");
    segunda = (await uno(db, "select resolver() as r")).r;
    const despues = await uno(db, "select (select count(*) from lector)::int l, (select count(*) from enlace_fuente)::int e, (select count(*) from interaccion)::int i, (select count(*) from consentimiento)::int c");
    expect(despues).toEqual(antes);
    expect(segunda.filas_procesadas).toBe(primera.sin_identificar); // solo reintenta las que no se pudieron identificar
    expect(segunda.interacciones_nuevas + segunda.consentimientos_nuevos).toBe(0);
  });
});

describe("consentimiento", () => {
  it("ninguna persona sin permiso entra en la base de audiencias", async () => {
    const { n } = await uno(db, "select count(*)::int as n from v_audiencia_base where not (permiso_email or permiso_sms)");
    expect(n).toBe(0);
  });
  it("el canal elegido siempre tiene permiso y un dato de contacto", async () => {
    const { n } = await uno(db, `select count(*)::int as n from v_audiencia_base
      where (canal_contacto = 'email' and (not permiso_email or email is null))
         or (canal_contacto = 'sms' and (not permiso_sms or telefono is null))`);
    expect(n).toBe(0);
  });
});

describe("etapas calculadas = etapas según la verdad", () => {
  it("para cada persona con una sola ficha y sin mezclas, la etapa coincide con la que sale de sus compras reales", async () => {
    const ref = new Date("2026-12-01T00:00:00Z");
    const meses = (n) => { const d = new Date(ref); d.setUTCMonth(d.getUTCMonth() - n); return d; };
    const leer = (archivo, fuente, idCol, txCol, fechaCol, parse) =>
      readFileSync(archivo, "utf8").trim().split("\n").slice(1).map((l) => l.split(",")).map((c) => ({ c, fuente }))
        .map(({ c }) => ({ id: c[idCol], tx: c[txCol], fecha: parse(c[fechaCol]), fuente }));
    const dmy = (s) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s); if (!m) return null; const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])); return d.getUTCDate() === +m[1] ? d : null; };
    const isoh = (s) => new Date(s.slice(0, 10) + "T00:00:00Z");
    const compras = [
      ...leer("data/web_pedidos.csv", "web_pedido", 0, 1, 3, dmy),
      ...leer("data/tpv_tickets.csv", "tpv_ticket", 0, 1, 5, isoh),
    ];
    const porPersona = new Map();
    for (const c of compras) {
      const p = personaDe(c.fuente, c.id);
      if (!p || !c.fecha || !raizDeFila.has(`${c.fuente}:${c.id}`)) continue;
      if (!porPersona.has(p)) porPersona.set(p, new Map());
      const m = porPersona.get(p);
      if (!m.has(c.tx) || m.get(c.tx) < c.fecha) m.set(c.tx, c.fecha);
    }
    const etapa = (txs) => {
      const fechas = [...txs.values()];
      const n = fechas.length, n6 = fechas.filter((f) => f >= meses(6)).length;
      const ultima = fechas.length ? new Date(Math.max(...fechas)) : null;
      if (n === 0) return "potencial";
      if (n === 1) return ultima >= meses(5) ? "nuevo" : "desactivado";
      if (n6 >= 3) return "habitual";
      if (n >= 3 && ultima < meses(9)) return "dormido";
      return "ocasional";
    };
    let comprobadas = 0, distintas = [];
    for (const [p, raices] of raicesPorPersona) {
      if (!p || raices.size !== 1) continue;
      const raiz = [...raices][0];
      if (personasPorRaiz.get(raiz).size !== 1) continue;
      const esperada = etapa(porPersona.get(p) ?? new Map());
      const { etapa: real } = await uno(db, "select etapa from v_lector where lector_id = $1", [raiz]);
      comprobadas++;
      if (real !== esperada) distintas.push({ p, esperada, real });
    }
    console.log(`Etapas comprobadas: ${comprobadas}; distintas: ${distintas.length}`);
    expect(distintas).toEqual([]);
    expect(comprobadas).toBeGreaterThan(300);
  });
});
