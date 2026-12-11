import { Suspense } from "react";
import { supabase, datos } from "@/lib/supabase";
import { numero, pct } from "@/lib/formato";
import { Cargando } from "@/components/insignias";

const SQL = "https://github.com/mdelgadog2710-coder/DDM/blob/main/supabase/migrations/0007_segmentos_calidad.sql";

// Qué debería hacer la librería con cada número (decisión de negocio, no cálculo)
const QUE_HACER: Record<number, string> = {
  1: "Pedir el email en caja al pasar la tarjeta de socio: es el dato que más audiencias abre.",
  2: "Ofrecer algo concreto a cambio del permiso (avisos de sus sagas, invitaciones a presentaciones).",
  3: "Es lo que ganamos el primer día: sin unificar, estas filas habrían sido personas «nuevas» repetidas.",
  4: "Revisar por qué esas filas llegan sin un dato válido (formularios sin validar el email o el móvil).",
  5: "No gastar en ellas: una campaña de reactivación con fecha de fin, y quien no responda se deja de contactar.",
  6: "Son las que guardamos y no podemos usar: si tras pedir permiso no lo dan, valorar dejar de guardarlas.",
};

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Calidad de datos</h1>
      <p className="mb-4 max-w-3xl text-sm text-zinc-600">
        Seis números calculados en vivo, cada uno con su denominador. La consulta de cada uno está en{" "}
        <a className="underline" href={SQL}>supabase/migrations/0007_segmentos_calidad.sql</a> (vista <code>v_calidad</code>).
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
              <strong>{numero(f.valor)}</strong> de {numero(f.denominador)} {f.unidad}
            </p>
            <p className="mt-2 text-xs text-zinc-500">{f.explicacion}</p>
            <p className="mt-2 text-xs text-zinc-800"><span className="font-medium">Qué hacer: </span>{QUE_HACER[f.orden]}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded border border-stone-200 bg-white p-4 text-sm">
        <p>
          <strong>Además:</strong> {numero(anon.tickets_anonimos)} de {numero(anon.tickets_total)} tickets de caja (
          {pct(anon.tickets_anonimos, anon.tickets_total)}) se pagaron sin tarjeta de socio. Esas ventas no se pueden
          atribuir a nadie y no entran en el CRM: no sabemos si son de alguien que ya está en la base y no enseñó la tarjeta, o de alguien nuevo.
        </p>
      </div>
    </>
  );
}
