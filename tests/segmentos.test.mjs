// Fase 8 y 9: segmentos como reglas JSON, disparador de saga y panel de calidad.
// Lo importante: NADIE sin permiso puede salir en una audiencia, se pida lo que se pida.
import { describe, it, expect, beforeAll } from "vitest";
import { baseConDatos, filas, uno } from "./db.mjs";

let db;
beforeAll(async () => {
  db = await baseConDatos();
  await db.query("select resolver()");
}, 60000);

const aud = (def) => filas(db, "select * from audiencia($1::jsonb)", [JSON.stringify(def)]);
const n = async (sql) => Number((await uno(db, sql)).n);

const SEG1 = { reglas: [{ campo: "etapa", op: "en", valor: ["potencial"] }] };
const REACTIVACION = { reglas: [{ campo: "dias_sin_actividad", op: ">=", valor: 270 }] };
const SEG2 = { reglas: [
  { campo: "compras_tienda", op: ">=", valor: 1 },
  { campo: "compras_web", op: "=", valor: 0 },
  { campo: "tiene_email", op: "=", valor: false },
] };

describe("audiencia(def)", () => {
  it("sin reglas devuelve exactamente la audiencia base (solo personas con permiso)", async () => {
    const todas = await aud({ reglas: [] });
    expect(todas.length).toBe(await n("select count(*) n from v_audiencia_base"));
    expect(todas.every((p) => p.canal_contacto === "email" || p.canal_contacto === "sms")).toBe(true);
  });

  it("los dos segmentos del plan coinciden con la misma pregunta hecha a mano en SQL", async () => {
    expect((await aud(SEG1)).length).toBe(await n("select count(*) n from v_lector where etapa = 'potencial' and canal_contacto is not null"));
    expect((await aud(SEG2)).length).toBe(await n(
      "select count(*) n from v_lector where compras_tienda >= 1 and compras_web = 0 and email is null and canal_contacto is not null"));
  });

  it("reactivación: con permiso, con actividad previa y ninguna en 9 meses (quien nunca tuvo actividad no entra)", async () => {
    const r = await aud(REACTIVACION);
    expect(r.length).toBe(await n("select count(*) n from v_lector where dias_sin_actividad >= 270 and canal_contacto is not null"));
    expect(r.every((p) => p.ultima_actividad !== null && p.dias_sin_actividad >= 270)).toBe(true);
  });

  it("no hay forma de pedir a quien no tiene permiso", async () => {
    expect(await aud({ reglas: [{ campo: "canal_contacto", op: "no_en", valor: ["email", "sms"] }] })).toHaveLength(0);
    expect(await aud({ reglas: [{ campo: "permiso_email", op: "=", valor: false }, { campo: "permiso_sms", op: "=", valor: false }] })).toHaveLength(0);
  });

  it("rechaza campos y operadores que no están en la lista blanca", async () => {
    await expect(aud({ reglas: [{ campo: "email", op: "=", valor: 1 }] })).rejects.toThrow(/Field not allowed/);
    await expect(aud({ reglas: [{ campo: "compras", op: "> 0 or true --", valor: 1 }] })).rejects.toThrow(/Invalid rule/);
    await expect(aud({ reglas: [{ campo: "compras", op: ">=", valor: "1" }] })).rejects.toThrow(/Invalid rule/);
    await expect(aud({ nada: [] })).rejects.toThrow(/reglas/);
  });

  it("un valor con SQL dentro se trata como texto, no como código", async () => {
    expect(await aud({ reglas: [{ campo: "etapa", op: "en", valor: ["x') or true --"] }] })).toHaveLength(0);
    expect(await n("select count(*) n from lector")).toBeGreaterThan(0); // nada se ha roto
  });
});

describe("guardar segmentos con la clave pública", () => {
  it("guarda una definición válida y rechaza una inválida", async () => {
    await db.exec("set role anon");
    try {
      await db.query("insert into segmento (nombre, definicion) values ($1, $2)", ["Prueba", JSON.stringify(SEG1)]);
      await expect(db.query("insert into segmento (nombre, definicion) values ($1, $2)", ["Mala", JSON.stringify({ reglas: [{ campo: "nombre", op: "=", valor: 1 }] })])).rejects.toThrow();
      await expect(db.query("delete from segmento")).rejects.toThrow(); // no puede borrar
      await expect(db.query("insert into consentimiento (lector_id, canal, estado, origen, fecha, fuente, fila_origen_id) values (8, 'email', 'otorgado', 'web', '2026-01-01', 'x', 'x')")).rejects.toThrow();
    } finally {
      await db.exec("reset role");
    }
    expect(await n("select count(*) n from segmento where nombre = 'Prueba'")).toBe(1);
  });
});

describe("disparador: sale el siguiente tomo", () => {
  it("solo entra quien compró el tomo anterior, no tiene el nuevo, tiene permiso y su ficha no está por revisar", async () => {
    const entran = await filas(db, "select d.*, v.revisar, v.canal_contacto as canal from v_disparador_saga d join v_lector v using (lector_id)");
    expect(entran.length).toBeGreaterThan(0);
    for (const e of entran) {
      expect(e.canal).not.toBeNull();
      expect(e.revisar).toBe(false);
      const tiene = await n(`select count(*) n from interaccion i join v_raiz r using (lector_id) where r.raiz = ${e.lector_id} and i.isbn = '${e.isbn}'`);
      expect(tiene).toBe(0);
    }
  });

  it("el grupo de control es estable y separa ~10 % (medido sobre todas las personas y sagas)", async () => {
    // Con los datos actuales entran muy pocas personas por lanzamiento, así que el
    // reparto se comprueba sobre todas las combinaciones persona × saga posibles.
    const sql = `select count(*) filter (where en_grupo_control(l.lector_id, s.saga))::float / count(*) as p
                 from lector l cross join (select distinct saga from libro where saga is not null) s`;
    const a = Number((await uno(db, sql)).p);
    expect(Number((await uno(db, sql)).p)).toBe(a); // estable
    expect(a).toBeGreaterThan(0.07);
    expect(a).toBeLessThan(0.13);
  });
});

describe("panel de calidad", () => {
  it("seis números, cada uno con un denominador mayor o igual que la cifra", async () => {
    const q = await filas(db, "select * from v_calidad order by orden");
    expect(q.map((x) => x.orden)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const x of q) {
      expect(Number(x.denominador)).toBeGreaterThan(0);
      expect(Number(x.valor)).toBeLessThanOrEqual(Number(x.denominador));
    }
  });

  it("las cifras cuadran con el resto del sistema", async () => {
    const q = Object.fromEntries((await filas(db, "select orden, valor, denominador from v_calidad")).map((x) => [x.orden, x]));
    expect(Number(q[2].valor) + Number(q[6].valor)).toBe(Number(q[2].denominador)); // con permiso + sin canal = todas
    expect(Number(q[4].valor)).toBe(16); // las filas sin identificar que deja resolver()
    expect(Number(q[3].valor)).toBe(1533 + 852 + 13); // pasadas 1–3
  });
});
