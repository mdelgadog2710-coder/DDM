import { Suspense } from "react";
import Link from "next/link";
import { supabase, datos } from "@/lib/supabase";
import { codigo, bd, FUENTES, PASADAS, numero, pct } from "@/lib/formato";
import { Cargando } from "@/components/insignias";

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Identity: how we decide who is who</h1>
      <p className="mb-4 max-w-3xl text-sm text-zinc-600">
        The four sources share no identifier. Each incoming row is compared with the existing records using these
        rules, in this order; the first one that applies decides. Before comparing, the data is cleaned: email in lower
        case without spaces, mobile in +34 format without separators, name without accents. A value that cannot be
        interpreted safely (an email without @, a mobile with missing digits) is discarded, not guessed.
      </p>
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

const cuenta = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
  const r = await q;
  if (r.error) throw new Error(r.error.message);
  return r.count ?? 0;
};

async function Contenido() {
  const enlace = () => supabase.from("enlace_fuente").select("*", { count: "exact", head: true });
  const [porPasada, revisadas, identificables, fusiones, cola] = await Promise.all([
    Promise.all([1, 2, 3, 4, 5].map((p) => cuenta(enlace().eq("pasada", p)))),
    cuenta(enlace().eq("revisar", true)),
    cuenta(supabase.from("v_fila_fuente").select("*", { count: "exact", head: true })),
    supabase.from("fusion").select("*").order("fusion_id").then(datos),
    supabase.from("cola_revision").select("*").order("revision_id").then(datos),
  ]);
  const enlazadas = porPasada.reduce((a, b) => a + b, 0);
  const sinIdentificar = identificables - enlazadas;

  type Cola = { revision_id: number; lector_nuevo: number; lector_candidato: number; fuente: string; fila_origen_id: string; estado: string };
  type Fusion = { fusion_id: number; absorbido: number; superviviente: number; motivo: string; fuente: string; fila_origen_id: string };
  const idsNombre = [...new Set((cola as Cola[]).flatMap((c) => [c.lector_nuevo, c.lector_candidato]))];
  const nombres = new Map(
    (idsNombre.length ? datos(await supabase.from("lector").select("lector_id, nombre").in("lector_id", idsNombre)) : []).map((l) => [l.lector_id, l.nombre]),
  );

  return (
    <div className="space-y-6">
      <section className="overflow-x-auto rounded border border-stone-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs uppercase tracking-wide text-zinc-600">
            <tr><th className="px-3 py-2">Pass</th><th className="px-3 py-2">What matches</th><th className="px-3 py-2">Confidence</th><th className="px-3 py-2">What happens</th><th className="px-3 py-2 text-right">Rows</th><th className="px-3 py-2 text-right">% of {numero(identificables)}</th></tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4, 5].map((p, i) => (
              <tr key={p} className="border-t border-stone-100">
                <td className="px-3 py-2 font-semibold">{p}</td>
                <td className="px-3 py-2">{PASADAS[p].texto}</td>
                <td className="px-3 py-2">{PASADAS[p].confianza}</td>
                <td className="px-3 py-2">{PASADAS[p].accion}</td>
                <td className="px-3 py-2 text-right">{numero(porPasada[i])}</td>
                <td className="px-3 py-2 text-right">{pct(porPasada[i], identificables)}</td>
              </tr>
            ))}
            <tr className="border-t border-stone-100 text-zinc-600">
              <td className="px-3 py-2">—</td>
              <td className="px-3 py-2" colSpan={3}>Unidentified: the row has no valid email, mobile or card (it cannot be linked to anyone)</td>
              <td className="px-3 py-2 text-right">{numero(sinIdentificar)}</td>
              <td className="px-3 py-2 text-right">{pct(sinIdentificar, identificables)}</td>
            </tr>
          </tbody>
        </table>
        <p className="px-3 py-2 text-xs text-zinc-500">
          Base: {numero(identificables)} identifiable rows from the four sources. Till sales without a member card are
          anonymous and are not included (they are counted in <Link className="underline" href="/quality">Data quality</Link>).
          {" "}{numero(revisadas)} rows were flagged for review.
        </p>
      </section>

      <section className="max-w-3xl space-y-2 text-sm text-zinc-700">
        <h2 className="font-semibold text-zinc-900">Why these rules</h2>
        <p>
          <strong>Never merge on name alone.</strong> Two people can share a name. If only the name matches, a new record
          is created and the pair goes to the queue below for someone to decide. We prefer two records for the same person
          (fixed by merging) to one record holding two people (it mixes purchases and consents).
        </p>
        <p>
          <strong>Same mobile with a different email</strong> is merged but flagged: it is usually the same person with
          two email addresses, although it can also be a shared family phone.
        </p>
        <p>
          <strong>Merging deletes nothing.</strong> The absorbed record still exists and points to the survivor; undoing a
          merge means removing that pointer.
        </p>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Records merged automatically ({(fusiones as Fusion[]).length})</h2>
        <p className="mb-2 text-xs text-zinc-500">A row carried details from two different records and linked them. All are flagged for review.</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {(fusiones as Fusion[]).map((f) => (
            <li key={f.fusion_id}>
              <Link className="font-mono underline" href={`/contacts/${f.superviviente}`}>{codigo(f.superviviente)}</Link> ← {codigo(f.absorbido)}
              <span className="text-xs text-zinc-500"> · {bd(f.motivo)} ({FUENTES[f.fuente]})</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Review queue: same name, nothing else in common ({(cola as Cola[]).length})</h2>
        <p className="mb-2 text-xs text-zinc-500">
          Not merged. Someone at the bookshop should look at each pair (for example, by asking at the till) and decide.
        </p>
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs text-zinc-600">
            <tr><th className="px-2 py-1">New record</th><th className="px-2 py-1">Possible duplicate of</th><th className="px-2 py-1">Name</th><th className="px-2 py-1">Arrived via</th><th className="px-2 py-1">Status</th></tr>
          </thead>
          <tbody>
            {(cola as Cola[]).map((c) => (
              <tr key={c.revision_id} className="border-t border-stone-100">
                <td className="px-2 py-1"><Link className="font-mono underline" href={`/contacts/${c.lector_nuevo}`}>{codigo(c.lector_nuevo)}</Link></td>
                <td className="px-2 py-1"><Link className="font-mono underline" href={`/contacts/${c.lector_candidato}`}>{codigo(c.lector_candidato)}</Link></td>
                <td className="px-2 py-1">{nombres.get(c.lector_nuevo)}{nombres.get(c.lector_candidato) !== nombres.get(c.lector_nuevo) && ` / ${nombres.get(c.lector_candidato)}`}</td>
                <td className="px-2 py-1 text-xs">{FUENTES[c.fuente]} · {c.fila_origen_id}</td>
                <td className="px-2 py-1 text-xs">{bd(c.estado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
