import { Suspense } from "react";
import Link from "next/link";
import { supabase, datos } from "@/lib/supabase";
import { codigo, FUENTES, PASADAS, numero, pct } from "@/lib/formato";
import { Cargando } from "@/components/insignias";

export default function Page() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Identidad: cómo se decide quién es quién</h1>
      <p className="mb-4 max-w-3xl text-sm text-zinc-600">
        Las cuatro fuentes no comparten ningún identificador. Cada fila que llega se compara con las fichas que ya
        existen siguiendo estas reglas, en este orden; la primera que se cumple decide. Antes de comparar, los datos
        se limpian: email en minúsculas y sin espacios, móvil en formato +34 sin separadores, nombre sin tildes. Un dato
        que no se puede interpretar con seguridad (un email sin @, un móvil al que le faltan cifras) se descarta, no se adivina.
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
            <tr><th className="px-3 py-2">Pasada</th><th className="px-3 py-2">Qué coincide</th><th className="px-3 py-2">Confianza</th><th className="px-3 py-2">Qué se hace</th><th className="px-3 py-2 text-right">Filas</th><th className="px-3 py-2 text-right">% de {numero(identificables)}</th></tr>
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
              <td className="px-3 py-2" colSpan={3}>Sin identificar: la fila no trae ningún email, móvil ni tarjeta válidos (no se puede unir a nadie)</td>
              <td className="px-3 py-2 text-right">{numero(sinIdentificar)}</td>
              <td className="px-3 py-2 text-right">{pct(sinIdentificar, identificables)}</td>
            </tr>
          </tbody>
        </table>
        <p className="px-3 py-2 text-xs text-zinc-500">
          Base: {numero(identificables)} filas identificables de las cuatro fuentes. Las ventas de caja sin tarjeta de
          socio son anónimas y no entran (se cuentan en <Link className="underline" href="/calidad">Calidad de datos</Link>).
          {" "}{numero(revisadas)} filas quedaron marcadas para revisar.
        </p>
      </section>

      <section className="max-w-3xl space-y-2 text-sm text-zinc-700">
        <h2 className="font-semibold text-zinc-900">Por qué estas reglas</h2>
        <p>
          <strong>Nunca se une solo por el nombre.</strong> Dos personas pueden llamarse igual. Si solo coincide el nombre,
          se crea una ficha nueva y la pareja pasa a la cola de abajo para que alguien decida. Preferimos dos fichas de la
          misma persona (se arregla uniendo) que una ficha con dos personas (mezcla compras y permisos).
        </p>
        <p>
          <strong>Mismo móvil con otro email</strong> se une, pero se marca: suele ser la misma persona con dos correos,
          aunque también puede ser un móvil familiar compartido.
        </p>
        <p>
          <strong>Unir no borra nada.</strong> La ficha absorbida sigue existiendo y apunta a la superviviente; deshacer una
          unión es quitar esa flecha.
        </p>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Fichas unidas automáticamente ({(fusiones as Fusion[]).length})</h2>
        <p className="mb-2 text-xs text-zinc-500">Una fila trajo datos de dos fichas distintas y las unió. Todas quedan marcadas para revisar.</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {(fusiones as Fusion[]).map((f) => (
            <li key={f.fusion_id}>
              <Link className="font-mono underline" href={`/contactos/${f.superviviente}`}>{codigo(f.superviviente)}</Link> ← {codigo(f.absorbido)}
              <span className="text-xs text-zinc-500"> · {f.motivo} ({FUENTES[f.fuente]})</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Cola de revisión: mismo nombre, nada más en común ({(cola as Cola[]).length})</h2>
        <p className="mb-2 text-xs text-zinc-500">
          No se han unido. Una persona de la librería debería mirar cada pareja (por ejemplo, preguntando en caja) y decidir.
        </p>
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs text-zinc-600">
            <tr><th className="px-2 py-1">Ficha nueva</th><th className="px-2 py-1">Posible duplicado de</th><th className="px-2 py-1">Nombre</th><th className="px-2 py-1">Llegó por</th><th className="px-2 py-1">Estado</th></tr>
          </thead>
          <tbody>
            {(cola as Cola[]).map((c) => (
              <tr key={c.revision_id} className="border-t border-stone-100">
                <td className="px-2 py-1"><Link className="font-mono underline" href={`/contactos/${c.lector_nuevo}`}>{codigo(c.lector_nuevo)}</Link></td>
                <td className="px-2 py-1"><Link className="font-mono underline" href={`/contactos/${c.lector_candidato}`}>{codigo(c.lector_candidato)}</Link></td>
                <td className="px-2 py-1">{nombres.get(c.lector_nuevo)}{nombres.get(c.lector_candidato) !== nombres.get(c.lector_nuevo) && ` / ${nombres.get(c.lector_candidato)}`}</td>
                <td className="px-2 py-1 text-xs">{FUENTES[c.fuente]} · {c.fila_origen_id}</td>
                <td className="px-2 py-1 text-xs">{c.estado}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
