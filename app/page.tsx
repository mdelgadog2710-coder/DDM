import { Suspense } from "react";
import Link from "next/link";
import { supabase, datos } from "@/lib/supabase";
import { ETAPAS, ORDEN_ETAPAS, dia, numero, pct } from "@/lib/formato";
import { Etapa, Cargando } from "@/components/insignias";

export default function Page() {
  return (
    <>
      <h1 className="mb-1 font-serif text-3xl font-semibold">Librería Guindalera</h1>
      <p className="mb-6 max-w-3xl text-zinc-600">
        A CRM to know who buys, who comes to events and who has given us permission to contact them, built from four
        sources that today do not talk to each other: the website, its orders, the shop till and event registrations.
      </p>
      <Suspense fallback={<Cargando />}>
        <Resumen />
      </Suspense>
    </>
  );
}

async function Resumen() {
  const [ajustes, lectores] = await Promise.all([
    supabase.from("ajustes").select("fecha_referencia").single().then(datos),
    supabase.from("v_lector").select("etapa, canal_contacto").range(0, 9999).then(datos),
  ]);
  const total = lectores.length;
  const conPermiso = lectores.filter((l) => l.canal_contacto).length;
  const porEtapa = (e: string) => lectores.filter((l) => l.etapa === e);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Cifra titulo="People" valor={numero(total)} nota="unique records after merging the sources" />
        <Cifra titulo="With contact consent" valor={numero(conPermiso)} nota={`${pct(conPermiso, total)} of ${numero(total)} people`} />
        <Cifra titulo="Reference date" valor={dia(ajustes.fecha_referencia)} nota="“today” for every calculation (fixed so results can be reproduced)" />
      </div>

      <section className="overflow-x-auto rounded border border-stone-200 bg-white">
        <h2 className="px-3 pt-3 font-semibold">Lifecycle stages</h2>
        <p className="px-3 pb-2 text-xs text-zinc-500">
          Calculated from purchases only (one purchase = one order or one till receipt, not each book). Attending
          events counts as activity but does not change the stage.
        </p>
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs uppercase tracking-wide text-zinc-600">
            <tr><th className="px-3 py-2">Stage</th><th className="px-3 py-2">Rule</th><th className="px-3 py-2 text-right">People</th><th className="px-3 py-2 text-right">Of whom, with consent</th></tr>
          </thead>
          <tbody>
            {ORDEN_ETAPAS.map((e) => {
              const grupo = porEtapa(e);
              const permiso = grupo.filter((l) => l.canal_contacto).length;
              return (
                <tr key={e} className="border-t border-stone-100">
                  <td className="px-3 py-2"><Link href={`/contacts?stage=${e}`}><Etapa etapa={e} /></Link></td>
                  <td className="px-3 py-2">{ETAPAS[e].regla}</td>
                  <td className="px-3 py-2 text-right">{numero(grupo.length)} <span className="text-xs text-zinc-500">({pct(grupo.length, total)})</span></td>
                  <td className="px-3 py-2 text-right">{numero(permiso)} <span className="text-xs text-zinc-500">({pct(permiso, grupo.length)})</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) {
  return (
    <div className="rounded border border-stone-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-zinc-500">{titulo}</p>
      <p className="text-2xl font-semibold">{valor}</p>
      <p className="text-xs text-zinc-500">{nota}</p>
    </div>
  );
}
