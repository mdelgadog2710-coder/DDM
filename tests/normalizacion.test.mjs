// Fase 5: cada función de limpieza, con casos normales y casos feos.
// Regla: lo que no se puede interpretar con seguridad devuelve NULL.
import { describe, it, expect, beforeAll } from "vitest";
import { baseVacia, uno } from "./db.mjs";

let db;
beforeAll(async () => { db = await baseVacia(); });
const f = async (fn, v) => (await uno(db, `select ${fn}($1) as r`, [v])).r;

describe("norm_email", () => {
  it("quita espacios y pasa a minúsculas", async () => {
    expect(await f("norm_email", "  Ana.Lopez@EXAMPLE.com ")).toBe("ana.lopez@example.com");
  });
  it("no toca puntos ni +etiquetas (decisión: no se asume el mismo buzón)", async () => {
    expect(await f("norm_email", "ana.lopez+libros@example.com")).toBe("ana.lopez+libros@example.com");
  });
  it("devuelve NULL si no es un email", async () => {
    for (const v of ["ana.lopez@", "ana.lopez.example.com", "", "ana @example.com", null])
      expect(await f("norm_email", v)).toBeNull();
  });
});

describe("norm_telefono", () => {
  it("unifica los seis formatos a +34XXXXXXXXX", async () => {
    for (const v of ["612345678", "+34 612 345 678", "612-34-56-78", "0034612345678", "(+34) 612345678", "612 34 56 78", "34612345678"])
      expect(await f("norm_telefono", v)).toBe("+34612345678");
  });
  it("devuelve NULL si está incompleto o no es español", async () => {
    for (const v of ["612 34 56", "512345678", "+44 7700 900123", "llamar tarde", "", null])
      expect(await f("norm_telefono", v)).toBeNull();
  });
});

describe("norm_nombre", () => {
  it("compara sin tildes, mayúsculas ni dobles espacios", async () => {
    expect(await f("norm_nombre", "MARÍA  LÓPEZ")).toBe("maria lopez");
    expect(await f("norm_nombre", "Maria Lopez ")).toBe("maria lopez");
    expect(await f("norm_nombre", "Mª Carmen Núñez")).toBe("maria carmen nunez");
  });
  it("devuelve NULL si hay cifras (un teléfono en el campo nombre) o falta el apellido", async () => {
    for (const v of ["612345678", "Ana 2", "Ana", "", null]) expect(await f("norm_nombre", v)).toBeNull();
  });
});

describe("parse_momento", () => {
  it("lee los tres formatos de fecha de las fuentes", async () => {
    const iso = async (v) => (await uno(db, "select to_char(parse_momento($1) at time zone 'Europe/Madrid', 'YYYY-MM-DD HH24:MI') as r", [v])).r;
    expect(await iso("2026-03-05")).toBe("2026-03-05 00:00");
    expect(await iso("05/03/2026")).toBe("2026-03-05 00:00");
    expect(await iso("2026-03-05 18:42")).toBe("2026-03-05 18:42");
  });
  it("devuelve NULL con fechas imposibles o formatos desconocidos", async () => {
    for (const v of ["31/02/2026", "2026-13-01", "5/3/2026", "marzo 2026", "", null])
      expect(await f("parse_momento", v)).toBeNull();
  });
});

describe("parse_importe y parse_si_no", () => {
  it("acepta coma o punto decimal", async () => {
    expect(Number(await f("parse_importe", "18,90"))).toBe(18.9);
    expect(Number(await f("parse_importe", "18.90"))).toBe(18.9);
  });
  it("rechaza importes ambiguos", async () => {
    for (const v of ["1.234,50", "18,9,0", "-5", "", null]) expect(await f("parse_importe", v)).toBeNull();
  });
  it("sí/no explícitos; lo demás es NULL, no 'no'", async () => {
    expect(await f("parse_si_no", "Sí")).toBe(true);
    expect(await f("parse_si_no", "no")).toBe(false);
    for (const v of ["", "quizá", null]) expect(await f("parse_si_no", v)).toBeNull();
  });
});

it("las horas de los eventos se guardan como hora de Madrid, no UTC", async () => {
  const { baseConDatos } = await import("./db.mjs");
  const db = await baseConDatos();
  // EV016: 2024-03-18 19:00 en Madrid (horario de invierno, UTC+1) = 18:00 UTC
  const r = await uno(db, "select to_char(fecha at time zone 'UTC', 'YYYY-MM-DD HH24:MI') as utc from evento where evento_id = 'EV016'");
  expect(r.utc).toBe("2024-03-18 18:00");
});
