import { Suspense } from "react";
import Link from "next/link";
import { supabase, datos } from "@/lib/supabase";
import { PLAN, describir, type Definicion } from "@/lib/segmentos";
import { codigo, dia, diaHora, numero } from "@/lib/formato";
import { Cargando } from "@/components/insignias";

export default function Page() {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Segmentos</h1>
        <Link href="/segmentos/nuevo" className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white">+ Nuevo segmento</Link>
      </div>
      <p className="mb-6 max-w-3xl text-sm text-zinc-600">
        Un segmento es una regla, no una lista: cada vez que se abre se vuelve a calcular con los datos de ese momento.
        Todos parten de la audiencia con permiso de contacto; quien no lo ha dado no puede aparecer en ninguno.
      </p>
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

const recuento = async (def: unknown) => {
  const r = await supabase.rpc("audiencia", { def }, { count: "exact", head: true });
  return r.error ? null : r.count;
};

async function Contenido() {
  type Guardado = { segmento_id: number; nombre: string; definicion: Definicion; creado: string };
  const [guardados, planes, disparo, excluidos] = await Promise.all([
    supabase.from("segmento").select("*").order("segmento_id", { ascending: false }).limit(30).then(datos) as Promise<Guardado[]>,
    Promise.all(PLAN.map(async (p) => ({ ...p, n: await recuento(p.def) }))),
    supabase.from("v_disparador_saga").select("*").order("fecha_publicacion").order("lector_id").then(datos),
    supabase.from("v_disparador_saga_excluidos").select("*").then(datos),
  ]);
  const cuentas = await Promise.all(guardados.map((g) => recuento(g.definicion)));
  type Disparo = { isbn: string; titulo: string; fecha_publicacion: string; lector_id: number; nombre: string; canal_contacto: string; grupo: string };
  type Excl = { isbn: string; titulo: string; compraron_tomo_anterior: number; sin_permiso: number; ficha_por_revisar: number };
  const lanzamientos = (excluidos as Excl[]).map((e) => ({ ...e, filas: (disparo as Disparo[]).filter((d) => d.isbn === e.isbn) }));

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-2 font-semibold">Plan de activación: los dos segmentos</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {planes.map((p) => (
            <div key={p.clave} className="rounded border border-stone-200 bg-white p-4">
              <p className="font-medium">{p.nombre}</p>
              <p className="text-3xl font-semibold">{p.n === null ? "—" : numero(p.n)} <span className="text-sm font-normal text-zinc-500">personas ahora</span></p>
              <p className="mt-1 text-xs text-zinc-500">{p.def.reglas.map(describir).join(" · ")}</p>
              <p className="mt-2 text-sm text-zinc-700">{p.para_que}</p>
              <Link href={`/segmentos/nuevo?plan=${p.clave}`} className="mt-2 inline-block text-sm underline">Abrir en el constructor →</Link>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-1 font-semibold">Disparador: sale el siguiente tomo de una saga que sigues</h2>
        <dl className="mb-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div><dt className="inline font-medium">Evento: </dt><dd className="inline">el día que se publica el tomo N de una saga.</dd></div>
          <div><dt className="inline font-medium">Entra: </dt><dd className="inline">quien compró el tomo N-1 y todavía no tiene el N.</dd></div>
          <div><dt className="inline font-medium">Excluidos: </dt><dd className="inline">sin permiso de contacto, y fichas marcadas para revisar (podrían mezclar a dos personas y el aviso revelaría la compra de una a la otra).</dd></div>
          <div><dt className="inline font-medium">Control: </dt><dd className="inline">1 de cada 10, fijo por persona y saga, no recibe el aviso. Se compara qué % compra el tomo N en 30 días.</dd></div>
        </dl>
        {lanzamientos.map((l) => (
          <div key={l.isbn} className="mt-3 border-t border-stone-100 pt-3 text-sm">
            <p className="font-medium">
              {l.titulo} · sale el {dia(l.filas[0]?.fecha_publicacion ?? null)}
            </p>
            <p className="text-zinc-700">
              Compraron el tomo anterior: <strong>{l.compraron_tomo_anterior}</strong> → sin permiso: {l.sin_permiso} · ficha por revisar: {l.ficha_por_revisar} →
              {" "}entran: <strong>{l.filas.length}</strong> ({l.filas.filter((f) => f.grupo === "envio").length} reciben el aviso, {l.filas.filter((f) => f.grupo === "control").length} en control)
            </p>
            <ul className="mt-1 text-xs text-zinc-600">
              {l.filas.map((f) => (
                <li key={f.lector_id}>
                  <Link className="font-mono underline" href={`/contactos/${f.lector_id}`}>{codigo(f.lector_id)}</Link> {f.nombre} · {f.canal_contacto} · {f.grupo}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-3 text-xs text-zinc-500">
          Con tan pocas personas por lanzamiento, el grupo de control de un solo lanzamiento no demuestra nada: el efecto
          se mide sumando todos los lanzamientos del año. Revisar las fichas marcadas antes de cada lanzamiento amplía la audiencia.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Segmentos guardados</h2>
        {guardados.length === 0 ? (
          <p className="text-sm text-zinc-500">Todavía no hay ninguno.</p>
        ) : (
          <table className="w-full rounded border border-stone-200 bg-white text-sm">
            <thead className="bg-stone-100 text-left text-xs uppercase tracking-wide text-zinc-600">
              <tr><th className="px-3 py-2">Nombre</th><th className="px-3 py-2">Regla</th><th className="px-3 py-2">Guardado</th><th className="px-3 py-2 text-right">Personas ahora</th></tr>
            </thead>
            <tbody>
              {guardados.map((g, i) => (
                <tr key={g.segmento_id} className="border-t border-stone-100">
                  <td className="px-3 py-2"><Link className="underline" href={`/segmentos/${g.segmento_id}`}>{g.nombre}</Link></td>
                  <td className="px-3 py-2 text-xs text-zinc-600">{g.definicion.reglas.map(describir).join(" · ") || "toda la audiencia con permiso"}</td>
                  <td className="px-3 py-2 text-xs">{diaHora(g.creado)}</td>
                  <td className="px-3 py-2 text-right">{cuentas[i] === null ? "—" : numero(cuentas[i]!)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
