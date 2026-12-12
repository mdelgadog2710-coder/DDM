import { Suspense } from "react";
import { supabase, datos } from "@/lib/supabase";
import { numero, pct } from "@/lib/formato";
import { Cargando } from "@/components/insignias";

const SQL = "https://github.com/mdelgadog2710-coder/DDM/blob/main/supabase/migrations/0008_textos_ingles.sql";

// What the bookshop should do about each number (a business decision, not a calculation)
const QUE_HACER: Record<number, string> = {
  1: "Ask for the email at the till when the member card is scanned: it is the detail that opens the most audiences.",
  2: "Offer something concrete in exchange for consent (alerts for their book series, invitations to author talks).",
  3: "This is what we gain on day one: without merging, these rows would have been repeated “new” people.",
  4: "Find out why these rows arrive without a valid detail (forms that do not validate the email or mobile).",
  5: "Do not spend on them: one reactivation campaign with an end date, and anyone who does not respond is no longer contacted.",
  6: "We store them but cannot use them: if they still refuse consent after being asked, consider no longer storing them.",
};

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Data quality</h1>
      <p className="mb-4 max-w-3xl text-sm text-zinc-600">
        Six numbers calculated live, each with its denominator. The query behind each one is in{" "}
        <a className="underline" href={SQL}>supabase/migrations/0008_textos_ingles.sql</a> (view <code>v_calidad</code>).
      </p>
      <Suspense fallback={<Cargando />}>
        <Panel />
      </Suspense>
    </>
  );
}

async function Panel() {
  type Fila = { orden: number; indicador: string; valor: number; denominador: number; unidad: string; explicacion: string };
  const [filas, anon] = await Promise.all([
    supabase.from("v_calidad").select("*").order("orden").then(datos) as Promise<Fila[]>,
    supabase.from("v_ventas_anonimas").select("*").single().then(datos) as Promise<{ tickets_anonimos: number; tickets_total: number }>,
  ]);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filas.map((f) => (
          <div key={f.orden} className="rounded border border-stone-200 bg-white p-4" data-testid={`calidad-${f.orden}`}>
            <p className="text-sm font-medium">{f.orden}. {f.indicador}</p>
            <p className="mt-1 text-3xl font-semibold">
              {pct(f.valor, f.denominador)}
            </p>
            <p className="text-sm text-zinc-700">
              <strong>{numero(f.valor)}</strong> of {numero(f.denominador)} {f.unidad}
            </p>
            <p className="mt-2 text-xs text-zinc-500">{f.explicacion}</p>
            <p className="mt-2 text-xs text-zinc-800"><span className="font-medium">What to do: </span>{QUE_HACER[f.orden]}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded border border-stone-200 bg-white p-4 text-sm">
        <p>
          <strong>Also:</strong> {numero(anon.tickets_anonimos)} of {numero(anon.tickets_total)} till receipts (
          {pct(anon.tickets_anonimos, anon.tickets_total)}) were paid without a member card. Those sales cannot be
          attributed to anyone and are not in the CRM: we do not know whether they belong to someone already in the database who did not show their card, or to someone new.
        </p>
      </div>
    </>
  );
}
