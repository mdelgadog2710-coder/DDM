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
        Un CRM para saber quién compra, quién viene a los eventos y quién nos ha dado permiso para escribirle, a partir de
        cuatro fuentes que hoy no se hablan: la web, sus pedidos, la caja de la tienda y las inscripciones a eventos.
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
        <Cifra titulo="Personas" valor={numero(total)} nota="fichas únicas tras unificar las fuentes" />
        <Cifra titulo="Con permiso de contacto" valor={numero(conPermiso)} nota={`${pct(conPermiso, total)} de ${numero(total)} personas`} />
        <Cifra titulo="Fecha de referencia" valor={dia(ajustes.fecha_referencia)} nota="«hoy» para todos los cálculos (fija para poder reproducirlos)" />
      </div>

      <section className="overflow-x-auto rounded border border-stone-200 bg-white">
        <h2 className="px-3 pt-3 font-semibold">Etapas del ciclo de vida</h2>
        <p className="px-3 pb-2 text-xs text-zinc-500">
          Se calculan solo con compras (una compra = un pedido o un ticket, no cada libro). Ir a eventos cuenta como
          actividad, pero no cambia la etapa.
        </p>
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs uppercase tracking-wide text-zinc-600">
            <tr><th className="px-3 py-2">Etapa</th><th className="px-3 py-2">Regla</th><th className="px-3 py-2 text-right">Personas</th><th className="px-3 py-2 text-right">De ellas, con permiso</th></tr>
          </thead>
          <tbody>
            {ORDEN_ETAPAS.map((e) => {
              const grupo = porEtapa(e);
              const permiso = grupo.filter((l) => l.canal_contacto).length;
              return (
                <tr key={e} className="border-t border-stone-100">
                  <td className="px-3 py-2"><Link href={`/contactos?etapa=${e}`}><Etapa etapa={e} /></Link></td>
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
