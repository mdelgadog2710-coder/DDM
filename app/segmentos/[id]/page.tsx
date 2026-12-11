import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { diaHora } from "@/lib/formato";
import type { Definicion } from "@/lib/segmentos";
import { Cargando } from "@/components/insignias";
import { Editor } from "../editor";

export default function Page({ params }: PageProps<"/segmentos/[id]">) {
  return (
    <>
      <Link href="/segmentos" className="text-sm text-zinc-600 underline">← Segmentos</Link>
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
        Guardado el {diaHora(s.creado)}. Se ha guardado la regla, no la lista: la cifra de abajo se acaba de calcular con
        los datos de hoy. · <a className="underline" href={`/segmentos/csv?id=${s.segmento_id}`}>CSV de este segmento</a>
      </p>
      <details className="mb-4 text-xs text-zinc-600">
        <summary className="cursor-pointer">Definición guardada (JSON)</summary>
        <pre className="mt-1 overflow-x-auto rounded bg-stone-100 p-2">{JSON.stringify(s.definicion, null, 2)}</pre>
      </details>
      <Editor inicial={s.definicion} nombreInicial={s.nombre} guardadoId={s.segmento_id} />
    </>
  );
}
