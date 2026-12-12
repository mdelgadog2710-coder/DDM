import { Suspense } from "react";
import Link from "next/link";
import { supabase, datos } from "@/lib/supabase";
import { codigo, dia, numero, ETAPAS, ORDEN_ETAPAS } from "@/lib/formato";
import type { Lector } from "@/lib/tipos";
import { Etapa, Permiso, Revisar, Cargando } from "@/components/insignias";

const POR_PAGINA = 25;
type Filtros = { q?: string; etapa?: string; permiso?: string; p?: string };

export default function Page({ searchParams }: PageProps<"/contactos">) {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Contactos</h1>
      <p className="mb-4 text-sm text-zinc-600">
        Una fila por persona, ya unificada a partir de las cuatro fuentes (web, pedidos, caja y eventos).
      </p>
      <Suspense fallback={<Cargando />}>
        <Lista filtros={searchParams as Promise<Filtros>} />
      </Suspense>
    </>
  );
}

// Busca por código CRM-, tarjeta de socio LG-, email, móvil o nombre. Un email o móvil puede ser el
// secundario de una ficha, así que se busca en las tablas de claves y se sube
// a la ficha superviviente (v_raiz).
async function idsQueCoinciden(q: string): Promise<number[] | null> {
  const lg = q.match(/^crm-?0*(\d+)$/i);
  if (lg) return [Number(lg[1])];
  let ids: number[] | null = null;
  if (/^lg-\d+$/i.test(q)) {
    // nº de tarjeta de socio
    ids = datos(await supabase.from("lector_tarjeta").select("lector_id").ilike("num_tarjeta", q)).map((r) => r.lector_id);
  } else if (q.includes("@") || /^[^\s]+\.[a-z]{2,}$/i.test(q)) {
    // parece un email o un dominio
    ids = datos(await supabase.from("lector_email").select("lector_id").ilike("email_norm", `%${q.toLowerCase()}%`)).map((r) => r.lector_id);
  } else if (/^[+\d\s]{4,}$/.test(q)) {
    ids = datos(await supabase.from("lector_telefono").select("lector_id").like("telefono_norm", `%${q.replace(/\D/g, "")}%`)).map((r) => r.lector_id);
  }
  if (ids === null) return null; // búsqueda por nombre
  if (ids.length === 0) return [];
  return datos(await supabase.from("v_raiz").select("raiz").in("lector_id", ids)).map((r) => r.raiz);
}

async function Lista({ filtros }: { filtros: Promise<Filtros> }) {
  const f = await filtros;
  const q = (f.q ?? "").replace(/[,()*%\\]/g, " ").trim(); // caracteres que rompen el filtro
  const pagina = Math.max(1, Number(f.p) || 1);

  let consulta = supabase.from("v_lector").select("*", { count: "exact" });
  if (q) {
    const ids = await idsQueCoinciden(q);
    consulta = ids === null ? consulta.ilike("nombre", `%${q}%`) : consulta.in("lector_id", ids.length ? ids : [-1]);
  }
  if (f.etapa && ETAPAS[f.etapa]) consulta = consulta.eq("etapa", f.etapa);
  if (f.permiso === "si") consulta = consulta.not("canal_contacto", "is", null);
  if (f.permiso === "no") consulta = consulta.is("canal_contacto", null);
  if (f.permiso === "revisar") consulta = consulta.eq("revisar", true);

  const desde = (pagina - 1) * POR_PAGINA;
  const r = await consulta.order("lector_id").range(desde, desde + POR_PAGINA - 1);
  const filas = datos(r) as Lector[];
  const total = r.count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const enlace = (p: number) => `/contactos?${new URLSearchParams({ ...(q && { q }), ...(f.etapa && { etapa: f.etapa }), ...(f.permiso && { permiso: f.permiso }), p: String(p) })}`;

  return (
    <>
      <form className="mb-4 flex flex-wrap items-end gap-3 rounded border border-stone-200 bg-white p-3 text-sm">
        <label className="flex flex-col gap-1">
          Buscar
          <input name="q" defaultValue={q} placeholder="Nombre, email, móvil, tarjeta o CRM-00012" className="w-72 rounded border border-zinc-300 px-2 py-1" />
        </label>
        <label className="flex flex-col gap-1">
          Etapa
          <select name="etapa" defaultValue={f.etapa ?? ""} className="rounded border border-zinc-300 px-2 py-1">
            <option value="">Todas</option>
            {ORDEN_ETAPAS.map((e) => <option key={e} value={e}>{ETAPAS[e].texto}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Permiso
          <select name="permiso" defaultValue={f.permiso ?? ""} className="rounded border border-zinc-300 px-2 py-1">
            <option value="">Todos</option>
            <option value="si">Con permiso de contacto</option>
            <option value="no">Sin permiso</option>
            <option value="revisar">Marcados para revisar</option>
          </select>
        </label>
        <button className="rounded bg-zinc-900 px-3 py-1.5 text-white">Filtrar</button>
        <Link href="/contactos" className="py-1.5 text-zinc-600 underline">Limpiar</Link>
      </form>

      <p className="mb-2 text-sm text-zinc-600">
        {numero(total)} {total === 1 ? "persona" : "personas"} · página {pagina} de {paginas}
      </p>

      <div className="overflow-x-auto rounded border border-stone-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs uppercase tracking-wide text-zinc-600">
            <tr>
              <th className="px-3 py-2">Código</th><th className="px-3 py-2">Nombre</th><th className="px-3 py-2">Email / móvil</th>
              <th className="px-3 py-2">Etapa</th><th className="px-3 py-2 text-right">Compras</th><th className="px-3 py-2">Última actividad</th>
              <th className="px-3 py-2">Permiso</th><th className="px-3 py-2 text-right">Fuentes</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((l) => (
              <tr key={l.lector_id} className="border-t border-stone-100 hover:bg-amber-50">
                <td className="px-3 py-2 font-mono text-xs"><Link className="underline" href={`/contactos/${l.lector_id}`}>{codigo(l.lector_id)}</Link></td>
                <td className="px-3 py-2">{l.nombre ?? <span className="text-zinc-600">sin nombre</span>} {l.revisar && <Revisar />}</td>
                <td className="px-3 py-2 text-xs text-zinc-700">
                  {l.email ?? "—"}{l.n_emails > 1 && <span className="text-zinc-600"> +{l.n_emails - 1}</span>}<br />
                  {l.telefono ?? "—"}{l.n_telefonos > 1 && <span className="text-zinc-600"> +{l.n_telefonos - 1}</span>}
                </td>
                <td className="px-3 py-2"><Etapa etapa={l.etapa} /></td>
                <td className="px-3 py-2 text-right">{l.compras}</td>
                <td className="px-3 py-2">{dia(l.ultima_actividad)}</td>
                <td className="px-3 py-2"><Permiso canal={l.canal_contacto} email={l.permiso_email} sms={l.permiso_sms} /></td>
                <td className="px-3 py-2 text-right" title="Número de fuentes distintas que aportan datos a esta ficha">{l.n_fuentes}</td>
              </tr>
            ))}
            {filas.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-zinc-500">Nadie coincide con estos filtros.</td></tr>}
          </tbody>
        </table>
      </div>

      <nav className="mt-3 flex gap-3 text-sm">
        {pagina > 1 && <Link className="underline" href={enlace(pagina - 1)}>← Anterior</Link>}
        {pagina < paginas && <Link className="underline" href={enlace(pagina + 1)}>Siguiente →</Link>}
      </nav>
    </>
  );
}
