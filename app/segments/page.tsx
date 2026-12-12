import { Suspense } from "react";
import Link from "next/link";
import { supabase, datos } from "@/lib/supabase";
import { PLAN, describir, type Definicion } from "@/lib/segmentos";
import { codigo, dia, diaHora, numero, bd } from "@/lib/formato";
import { Cargando } from "@/components/insignias";

export default function Page() {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Segments</h1>
        <Link href="/segments/new" className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white">+ New segment</Link>
      </div>
      <p className="mb-6 max-w-3xl text-sm text-zinc-600">
        A segment is a rule, not a list: each time it is opened it is recalculated with the data at that moment.
        All of them start from the audience with contact consent; anyone who has not given it cannot appear in any.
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
        <h2 className="mb-2 font-semibold">Activation plan: the two segments</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {planes.map((p) => (
            <div key={p.clave} className="rounded border border-stone-200 bg-white p-4">
              <p className="font-medium">{p.nombre}</p>
              <p className="text-3xl font-semibold">{p.n === null ? "—" : numero(p.n)} <span className="text-sm font-normal text-zinc-500">people now</span></p>
              <p className="mt-1 text-xs text-zinc-500">{p.def.reglas.map(describir).join(" · ")}</p>
              <p className="mt-2 text-sm text-zinc-700">{p.para_que}</p>
              <Link href={`/segments/new?plan=${p.clave}`} className="mt-2 inline-block text-sm underline">Open in the builder →</Link>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-1 font-semibold">Trigger: the next volume of a series you follow comes out</h2>
        <dl className="mb-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div><dt className="inline font-medium">Event: </dt><dd className="inline">the day volume N of a series is published.</dd></div>
          <div><dt className="inline font-medium">Enters: </dt><dd className="inline">anyone who bought volume N-1 and does not yet have volume N.</dd></div>
          <div><dt className="inline font-medium">Excluded: </dt><dd className="inline">no contact consent, and records flagged for review (they might mix two people, and the alert would reveal one person’s purchase to the other).</dd></div>
          <div><dt className="inline font-medium">Control: </dt><dd className="inline">1 in 10, fixed per person and series, does not receive the alert. We compare what % buys volume N within 30 days.</dd></div>
        </dl>
        {lanzamientos.map((l) => (
          <div key={l.isbn} className="mt-3 border-t border-stone-100 pt-3 text-sm">
            <p className="font-medium">
              {l.titulo} · out on {dia(l.filas[0]?.fecha_publicacion ?? null)}
            </p>
            <p className="text-zinc-700">
              Bought the previous volume: <strong>{l.compraron_tomo_anterior}</strong> → no consent: {l.sin_permiso} · record to review: {l.ficha_por_revisar} →
              {" "}enter: <strong>{l.filas.length}</strong> ({l.filas.filter((f) => f.grupo === "envio").length} receive the alert, {l.filas.filter((f) => f.grupo === "control").length} in control)
            </p>
            <ul className="mt-1 text-xs text-zinc-600">
              {l.filas.map((f) => (
                <li key={f.lector_id}>
                  <Link className="font-mono underline" href={`/contacts/${f.lector_id}`}>{codigo(f.lector_id)}</Link> {f.nombre} · {f.canal_contacto} · {bd(f.grupo)}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-3 text-xs text-zinc-500">
          With so few people per launch, the control group of a single launch proves nothing: the effect is measured by
          adding up all of the year’s launches. Reviewing flagged records before each launch widens the audience.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-semibold">Saved segments</h2>
        {guardados.length === 0 ? (
          <p className="text-sm text-zinc-500">None yet.</p>
        ) : (
          <table className="w-full rounded border border-stone-200 bg-white text-sm">
            <thead className="bg-stone-100 text-left text-xs uppercase tracking-wide text-zinc-600">
              <tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Rule</th><th className="px-3 py-2">Saved</th><th className="px-3 py-2 text-right">People now</th></tr>
            </thead>
            <tbody>
              {guardados.map((g, i) => (
                <tr key={g.segmento_id} className="border-t border-stone-100">
                  <td className="px-3 py-2"><Link className="underline" href={`/segments/${g.segmento_id}`}>{g.nombre}</Link></td>
                  <td className="px-3 py-2 text-xs text-zinc-600">{g.definicion.reglas.map(describir).join(" · ") || "the whole consented audience"}</td>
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
