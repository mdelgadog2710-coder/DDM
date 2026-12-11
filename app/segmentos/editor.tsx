"use client";
// Constructor de segmentos: cada cambio en los criterios vuelve a contar en la
// base de datos (con una pequeña espera para no contar a cada tecla).
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CAMPOS, OPERADORES, reglaPorDefecto, describir, type Definicion, type Regla } from "@/lib/segmentos";
import { contar, guardar, type Recuento } from "./acciones";

export function Editor({ inicial, nombreInicial = "", guardadoId }: { inicial: Definicion; nombreInicial?: string; guardadoId?: number }) {
  const [reglas, setReglas] = useState<Regla[]>(inicial.reglas);
  // Resultado junto con la definición que lo produjo: si no coincide con la actual, está contando
  const [resultado, setResultado] = useState<{ clave: string; r: Recuento } | null>(null);
  const [nombre, setNombre] = useState(nombreInicial);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, empezar] = useTransition();
  const router = useRouter();
  const def: Definicion = { reglas };
  const clave = JSON.stringify(def);
  const cambiado = clave !== JSON.stringify(inicial);
  const recuento = resultado?.r ?? null;
  const contando = resultado?.clave !== clave;

  useEffect(() => {
    let vigente = true;
    const t = setTimeout(async () => {
      const r = await contar(JSON.parse(clave));
      if (vigente) setResultado({ clave, r });
    }, 300);
    return () => { vigente = false; clearTimeout(t); };
  }, [clave]);

  const cambiar = (i: number, r: Regla) => setReglas(reglas.map((x, k) => (k === i ? r : x)));
  const total = recuento && "total" in recuento ? recuento.total : null;

  return (
    <div className="space-y-4">
      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-1 font-semibold">Criterios</h2>
        <p className="mb-3 text-xs text-zinc-500">
          Se cumplen todos a la vez. El permiso de contacto no es un criterio: quien no lo ha dado nunca aparece, lo
          garantiza la base de datos.
        </p>
        <ul className="space-y-2">
          {reglas.map((r, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <select aria-label="Campo" value={r.campo} onChange={(e) => cambiar(i, reglaPorDefecto(e.target.value))} className="rounded border border-zinc-300 px-2 py-1">
                {Object.entries(CAMPOS).map(([k, c]) => <option key={k} value={k}>{c.texto}</option>)}
              </select>
              <ValorRegla regla={r} onChange={(nr) => cambiar(i, nr)} />
              <button onClick={() => setReglas(reglas.filter((_, k) => k !== i))} className="text-xs text-zinc-500 underline">quitar</button>
            </li>
          ))}
        </ul>
        <button onClick={() => setReglas([...reglas, reglaPorDefecto("compras")])} className="mt-3 rounded border border-zinc-300 px-2 py-1 text-sm" disabled={reglas.length >= 10}>
          + Añadir criterio
        </button>
      </section>

      <section className="rounded border border-indigo-200 bg-indigo-50 p-4" aria-live="polite">
        {recuento && "error" in recuento ? (
          <p className="text-sm text-red-700">La base de datos rechaza esta definición: {recuento.error}</p>
        ) : (
          <>
            <p className="text-sm text-indigo-900">Personas en el segmento ahora mismo</p>
            <p className={`text-4xl font-semibold ${contando ? "opacity-40" : ""}`} data-testid="recuento">{total ?? "…"}</p>
            <p className="text-xs text-indigo-900/70">{reglas.length ? reglas.map(describir).join(" · ") : "Sin criterios: toda la audiencia con permiso"}</p>
            {recuento && "muestra" in recuento && recuento.muestra.length > 0 && (
              <p className="mt-2 text-xs text-zinc-600">
                Ejemplos: {recuento.muestra.map((m) => m.nombre ?? `CRM-${m.lector_id}`).join(", ")}{total! > recuento.muestra.length && "…"}
              </p>
            )}
          </>
        )}
      </section>

      <section className="flex flex-wrap items-end gap-3 rounded border border-stone-200 bg-white p-4 text-sm">
        <label className="flex flex-col gap-1">
          Nombre del segmento
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} className="w-80 rounded border border-zinc-300 px-2 py-1" />
        </label>
        <button
          disabled={guardando || (Boolean(guardadoId) && !cambiado && nombre === nombreInicial)}
          onClick={() => empezar(async () => {
            const r = await guardar(nombre, def);
            if ("error" in r) setAviso(r.error);
            else router.push(`/segmentos/${r.id}`);
          })}
          className="rounded bg-zinc-900 px-3 py-1.5 text-white disabled:opacity-40"
        >
          {guardadoId ? "Guardar como segmento nuevo" : "Guardar segmento"}
        </button>
        <a href={`/segmentos/csv?def=${encodeURIComponent(clave)}`} className="rounded border border-zinc-300 px-3 py-1.5" download>
          Descargar CSV{total !== null && ` (${total} filas)`}
        </a>
        {aviso && <p className="w-full text-red-700">{aviso}</p>}
        <p className="w-full text-xs text-zinc-500">
          Guardar guarda la regla, no la lista: al abrirlo otro día la cuenta se recalcula con los datos de ese día. El
          CSV lleva solo lo que necesita una campaña: código, nombre, canal y la dirección de ese canal.
        </p>
      </section>
    </div>
  );
}

function ValorRegla({ regla, onChange }: { regla: Regla; onChange: (r: Regla) => void }) {
  const c = CAMPOS[regla.campo];
  if (c.tipo === "si_no")
    return (
      <select aria-label="Valor" value={String(regla.valor)} onChange={(e) => onChange({ campo: regla.campo, op: "=", valor: e.target.value === "true" })} className="rounded border border-zinc-300 px-2 py-1">
        <option value="true">sí</option><option value="false">no</option>
      </select>
    );
  if (c.tipo === "lista") {
    const valores = regla.valor as string[];
    return (
      <>
        <select aria-label="Operador" value={regla.op} onChange={(e) => onChange({ ...regla, op: e.target.value as "en" | "no_en" } as Regla)} className="rounded border border-zinc-300 px-2 py-1">
          <option value="en">{OPERADORES.en}</option><option value="no_en">{OPERADORES.no_en}</option>
        </select>
        {c.opciones.map((o) => (
          <label key={o.valor} className="flex items-center gap-1 text-xs">
            <input type="checkbox" checked={valores.includes(o.valor)}
              onChange={(e) => {
                const nuevos = e.target.checked ? [...valores, o.valor] : valores.filter((v) => v !== o.valor);
                if (nuevos.length) onChange({ ...regla, valor: nuevos } as Regla);
              }} />
            {o.texto}
          </label>
        ))}
      </>
    );
  }
  return (
    <>
      <select aria-label="Operador" value={regla.op} onChange={(e) => onChange({ ...regla, op: e.target.value as ">=" | "<=" | "=" } as Regla)} className="rounded border border-zinc-300 px-2 py-1">
        {([">=", "<=", "="] as const).map((o) => <option key={o} value={o}>{OPERADORES[o]}</option>)}
      </select>
      <input aria-label="Valor" type="number" min={0} value={regla.valor as number}
        onChange={(e) => e.target.value !== "" && onChange({ ...regla, valor: Number(e.target.value) } as Regla)}
        className="w-24 rounded border border-zinc-300 px-2 py-1" />
      {c.unidad && <span className="text-xs text-zinc-500">{c.unidad}</span>}
    </>
  );
}
