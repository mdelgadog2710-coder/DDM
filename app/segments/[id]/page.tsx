import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { diaHora } from "@/lib/formato";
import type { Definicion } from "@/lib/segmentos";
import { Cargando } from "@/components/insignias";
import { Editor } from "../editor";

export default function Page({ params }: PageProps<"/segments/[id]">) {
  return (
    <>
      <Link href="/segments" className="text-sm text-zinc-600 underline">← Segments</Link>
      <Suspense fallback={<Cargando />}>
        <Guardado params={params} />
      </Suspense>
    </>
  );
}

async function Guardado({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const r = await supabase.from("segmento").select("*").eq("segmento_id", id).maybeSingle();
  if (r.error || !r.data) notFound();
  const s = r.data as { segmento_id: number; nombre: string; definicion: Definicion; creado: string };
  return (
    <>
      <h1 className="mt-2 text-2xl font-semibold">{s.nombre}</h1>
      <p className="mb-4 text-sm text-zinc-600">
        Saved on {diaHora(s.creado)}. The rule was saved, not the list: the figure below has just been calculated with
        today’s data. · <a className="underline" href={`/segments/csv?id=${s.segmento_id}`}>CSV for this segment</a>
      </p>
      <details className="mb-4 text-xs text-zinc-600">
        <summary className="cursor-pointer">Saved definition (JSON)</summary>
        <pre className="mt-1 overflow-x-auto rounded bg-stone-100 p-2">{JSON.stringify(s.definicion, null, 2)}</pre>
      </details>
      <Editor inicial={s.definicion} nombreInicial={s.nombre} guardadoId={s.segmento_id} />
    </>
  );
}
