import { Suspense } from "react";
import Link from "next/link";
import { supabase, datos } from "@/lib/supabase";
import { codigo, dia, numero, ETAPAS, ORDEN_ETAPAS } from "@/lib/formato";
import type { Lector } from "@/lib/tipos";
import { Etapa, Permiso, Revisar, Cargando } from "@/components/insignias";

const POR_PAGINA = 25;
type Filtros = { q?: string; stage?: string; consent?: string; p?: string };

export default function Page({ searchParams }: PageProps<"/contacts">) {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">Contacts</h1>
      <p className="mb-4 text-sm text-zinc-600">
        One row per person, already merged from the four sources (web sign-ups, web orders, till and events).
      </p>
      <Suspense fallback={<Cargando />}>
        <Lista filtros={searchParams as Promise<Filtros>} />
      </Suspense>
    </>
  );
}

// Searches by CRM- code, LG- member card, email, mobile or name. An email or mobile may be a
// record's secondary one, so the key tables are searched and the result is taken up
// to the surviving record (v_raiz).
async function idsQueCoinciden(q: string): Promise<number[]> {
  const lg = q.match(/^crm-?0*(\d+)$/i);
  if (lg) return [Number(lg[1])];
  let ids: number[];
  if (/^lg-\d+$/i.test(q)) {
    // member card number
    ids = datos(await supabase.from("lector_tarjeta").select("lector_id").ilike("num_tarjeta", q)).map((r) => r.lector_id);
  } else if (q.includes("@") || /^[^\s]+\.[a-z]{2,}$/i.test(q)) {
    // looks like an email or a domain
    ids = datos(await supabase.from("lector_email").select("lector_id").ilike("email_norm", `%${q.toLowerCase()}%`)).map((r) => r.lector_id);
  } else if (/^[+\d\s]{4,}$/.test(q)) {
    ids = datos(await supabase.from("lector_telefono").select("lector_id").like("telefono_norm", `%${q.replace(/\D/g, "")}%`)).map((r) => r.lector_id);
  } else {
    // search by name, compared the way the identity rule compares names (lower case,
    // no accents: "jimenez" finds "Jiménez"), plus the name exactly as written
    const n = q.replace(/\bm\.?ª/gi, "maria").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim() || q;
    const [porNorma, porNombre] = await Promise.all([
      supabase.from("lector").select("lector_id").ilike("nombre_norm", `%${n}%`).then(datos),
      supabase.from("lector").select("lector_id").ilike("nombre", `%${q}%`).then(datos),
    ]);
    ids = [...new Set([...porNorma, ...porNombre].map((r) => r.lector_id))];
  }
  if (ids.length === 0) return [];
  return datos(await supabase.from("v_raiz").select("raiz").in("lector_id", ids)).map((r) => r.raiz);
}

async function Lista({ filtros }: { filtros: Promise<Filtros> }) {
  const f = await filtros;
  const q = (f.q ?? "").replace(/[,()*%\\]/g, " ").trim(); // characters that break the filter
  const pagina = Math.max(1, Number(f.p) || 1);

  let consulta = supabase.from("v_lector").select("*", { count: "exact" });
  if (q) {
    const ids = await idsQueCoinciden(q);
    consulta = consulta.in("lector_id", ids.length ? ids : [-1]);
  }
  if (f.stage && ETAPAS[f.stage]) consulta = consulta.eq("etapa", f.stage);
  if (f.consent === "yes") consulta = consulta.not("canal_contacto", "is", null);
  if (f.consent === "no") consulta = consulta.is("canal_contacto", null);
  if (f.consent === "review") consulta = consulta.eq("revisar", true);

  const desde = (pagina - 1) * POR_PAGINA;
  const r = await consulta.order("lector_id").range(desde, desde + POR_PAGINA - 1);
  const filas = datos(r) as Lector[];
  const total = r.count ?? 0;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const enlace = (p: number) => `/contacts?${new URLSearchParams({ ...(q && { q }), ...(f.stage && { stage: f.stage }), ...(f.consent && { consent: f.consent }), p: String(p) })}`;

  return (
    <>
      <form className="mb-4 flex flex-wrap items-end gap-3 rounded border border-stone-200 bg-white p-3 text-sm">
        <label className="flex flex-col gap-1">
          Search
          <input name="q" defaultValue={q} placeholder="Name, email, mobile, card or CRM-00012" className="w-72 rounded border border-zinc-300 px-2 py-1" />
        </label>
        <label className="flex flex-col gap-1">
          Stage
          <select name="stage" defaultValue={f.stage ?? ""} className="rounded border border-zinc-300 px-2 py-1">
            <option value="">All</option>
            {ORDEN_ETAPAS.map((e) => <option key={e} value={e}>{ETAPAS[e].texto}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Consent
          <select name="consent" defaultValue={f.consent ?? ""} className="rounded border border-zinc-300 px-2 py-1">
            <option value="">All</option>
            <option value="yes">With contact consent</option>
            <option value="no">No consent</option>
            <option value="review">Flagged for review</option>
          </select>
        </label>
        <button className="rounded bg-zinc-900 px-3 py-1.5 text-white">Filter</button>
        <Link href="/contacts" className="py-1.5 text-zinc-600 underline">Clear</Link>
      </form>

      <p className="mb-2 text-sm text-zinc-600">
        {numero(total)} {total === 1 ? "person" : "people"} · page {pagina} of {paginas}
      </p>

      <div className="overflow-x-auto rounded border border-stone-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-stone-100 text-left text-xs uppercase tracking-wide text-zinc-600">
            <tr>
              <th className="px-3 py-2">Code</th><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email / mobile</th>
              <th className="px-3 py-2">Stage</th><th className="px-3 py-2 text-right">Purchases</th><th className="px-3 py-2">Last activity</th>
              <th className="px-3 py-2">Consent</th><th className="px-3 py-2 text-right">Sources</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((l) => (
              <tr key={l.lector_id} className="border-t border-stone-100 hover:bg-amber-50">
                <td className="px-3 py-2 font-mono text-xs"><Link className="underline" href={`/contacts/${l.lector_id}`}>{codigo(l.lector_id)}</Link></td>
                <td className="px-3 py-2">{l.nombre ?? <span className="text-zinc-600">no name</span>} {l.revisar && <Revisar />}</td>
                <td className="px-3 py-2 text-xs text-zinc-700">
                  {l.email ?? "—"}{l.n_emails > 1 && <span className="text-zinc-600"> +{l.n_emails - 1}</span>}<br />
                  {l.telefono ?? "—"}{l.n_telefonos > 1 && <span className="text-zinc-600"> +{l.n_telefonos - 1}</span>}
                </td>
                <td className="px-3 py-2"><Etapa etapa={l.etapa} /></td>
                <td className="px-3 py-2 text-right">{l.compras}</td>
                <td className="px-3 py-2">{dia(l.ultima_actividad)}</td>
                <td className="px-3 py-2"><Permiso canal={l.canal_contacto} email={l.permiso_email} sms={l.permiso_sms} /></td>
                <td className="px-3 py-2 text-right" title="Number of different sources contributing data to this record">{l.n_fuentes}</td>
              </tr>
            ))}
            {filas.length === 0 && <tr><td colSpan={8} className="px-3 py-6 text-center text-zinc-500">Nobody matches these filters.</td></tr>}
          </tbody>
        </table>
      </div>

      <nav className="mt-3 flex gap-3 text-sm">
        {pagina > 1 && <Link className="underline" href={enlace(pagina - 1)}>← Previous</Link>}
        {pagina < paginas && <Link className="underline" href={enlace(pagina + 1)}>Next →</Link>}
      </nav>
    </>
  );
}
