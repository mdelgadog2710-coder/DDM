import { Suspense } from "react";
import Link from "next/link";
import { PLAN, type Definicion } from "@/lib/segmentos";
import { Cargando } from "@/components/insignias";
import { Editor } from "../editor";

export default function Page({ searchParams }: PageProps<"/segments/new">) {
  return (
    <>
      <Link href="/segments" className="text-sm text-zinc-600 underline">← Segments</Link>
      <h1 className="mb-4 mt-2 text-2xl font-semibold">New segment</h1>
      <Suspense fallback={<Cargando />}>
        <Inicio parametros={searchParams} />
      </Suspense>
    </>
  );
}

async function Inicio({ parametros }: { parametros: Promise<Record<string, string | string[] | undefined>> }) {
  const p = (await parametros).plan;
  const plan = PLAN.find((x) => x.clave === p);
  const inicial: Definicion = plan?.def ?? { reglas: [{ campo: "compras", op: ">=", valor: 1 }] };
  return <Editor inicial={inicial} nombreInicial={plan?.nombre ?? ""} />;
}
