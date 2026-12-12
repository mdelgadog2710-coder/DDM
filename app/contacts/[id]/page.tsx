import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { supabase, datos } from "@/lib/supabase";
import { codigo, dia, momento, euros, bd, FUENTES, PASADAS, TIPOS, ETAPAS } from "@/lib/formato";
import type { Lector } from "@/lib/tipos";
import { Etapa, Permiso, Revisar, Cargando } from "@/components/insignias";

export default function Page({ params }: PageProps<"/contacts/[id]">) {
  return (
    <>
      <Link href="/contacts" className="text-sm text-zinc-600 underline">← Contacts</Link>
      <Suspense fallback={<Cargando texto="Loading record…" />}>
        <Ficha params={params} />
      </Suspense>
    </>
  );
}

type Interaccion = {
  interaccion_id: number; fecha: string; tipo: string; transaccion_id: string | null; importe_eur: number | null;
  fuente: string; fila_origen_id: string; libro: { titulo: string } | null; evento: { titulo: string } | null;
};
type Enlace = { lector_id: number; fuente: string; fila_origen_id: string; pasada: number; metodo: string; puntuacion: number | null; revisar: boolean };

// What arrived in each source row, before cleaning (to show the normalisation)
const ORIGEN: Record<string, { tabla: string; id: string; cols: string[] }> = {
  web_alta: { tabla: "src_web_alta", id: "cuenta_id", cols: ["nombre", "email", "telefono"] },
  web_pedido: { tabla: "src_web_pedido", id: "linea_id", cols: ["email"] },
  tpv_ticket: { tabla: "src_tpv_ticket", id: "linea_id", cols: ["num_tarjeta", "nombre_titular", "telefono_titular"] },
  evento_inscripcion: { tabla: "src_evento_inscripcion", id: "inscripcion_id", cols: ["nombre", "email", "telefono"] },
};

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  // If this record was absorbed by another, go to the survivor
  const raiz = datos<{ raiz: number } | null>(await supabase.from("v_raiz").select("raiz").eq("lector_id", id).maybeSingle());
  if (!raiz) notFound();
  if (raiz.raiz !== id) redirect(`/contacts/${raiz.raiz}?from=${id}`);

  const ids = datos(await supabase.from("v_raiz").select("lector_id").eq("raiz", id)).map((r) => r.lector_id);
  const [lector, emails, telefonos, tarjetas, permisos, historial, inter, enlaces, fusiones, cola] = await Promise.all([
    supabase.from("v_lector").select("*").eq("lector_id", id).single(),
    supabase.from("lector_email").select("email_norm").in("lector_id", ids),
    supabase.from("lector_telefono").select("telefono_norm").in("lector_id", ids),
    supabase.from("lector_tarjeta").select("num_tarjeta").in("lector_id", ids),
    supabase.from("v_consentimiento_vigente").select("*").eq("lector_id", id),
    supabase.from("consentimiento").select("*").in("lector_id", ids).order("fecha", { ascending: false }),
    supabase.from("interaccion").select("interaccion_id, fecha, tipo, transaccion_id, importe_eur, fuente, fila_origen_id, libro(titulo), evento(titulo)").in("lector_id", ids).order("fecha", { ascending: false }),
    supabase.from("enlace_fuente").select("*").in("lector_id", ids).order("pasada").order("fuente").order("fila_origen_id"),
    supabase.from("fusion").select("*").in("absorbido", ids),
    supabase.from("cola_revision").select("*").or(`lector_nuevo.in.(${ids}),lector_candidato.in.(${ids})`),
  ]).then((rs) => rs.map(datos));
  const l = lector as Lector;
  const filasEnlace = enlaces as Enlace[];

  // Original values of each linked row
  const originales = new Map<string, Record<string, string>>();
  await Promise.all(
    Object.entries(ORIGEN).map(async ([fuente, o]) => {
      const claves = filasEnlace.filter((e) => e.fuente === fuente).map((e) => e.fila_origen_id);
      if (!claves.length) return;
      const filas = datos(await supabase.from(o.tabla).select([o.id, ...o.cols].join(",")).in(o.id, claves)) as unknown as Record<string, string>[];
      filas.forEach((f) => originales.set(`${fuente}:${f[o.id]}`, f));
    }),
  );

  // Purchases: one line per transaction (order or receipt), with its books
  const momentos = new Map<string, { fecha: string; tipo: string; detalle: string[]; importe: number; fuente: string; ref: string }>();
  for (const i of inter as Interaccion[]) {
    const clave = i.transaccion_id ? `${i.tipo}:${i.transaccion_id}` : `${i.tipo}:${i.interaccion_id}`;
    const m = momentos.get(clave) ?? { fecha: i.fecha, tipo: i.tipo, detalle: [], importe: 0, fuente: i.fuente, ref: i.transaccion_id ?? i.fila_origen_id };
    if (i.libro) m.detalle.push(i.libro.titulo);
    else if (i.evento) m.detalle.push(i.evento.titulo);
    else if (i.tipo.startsWith("compra")) m.detalle.push("book not in the catalogue");
    m.importe += Number(i.importe_eur ?? 0);
    momentos.set(clave, m);
  }

  return (
    <div className="mt-3 space-y-6">
      <section className="rounded border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-2xl font-semibold">{l.nombre ?? "No name"}</h1>
          <span className="font-mono text-sm text-zinc-500">{codigo(l.lector_id)}</span>
          <Etapa etapa={l.etapa} />
          <Permiso canal={l.canal_contacto} email={l.permiso_email} sms={l.permiso_sms} />
          {l.revisar && <Revisar />}
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {codigo(l.lector_id)} is the CRM’s own identifier: it does not change even if the person changes email or mobile.
        </p>

        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
          <Dato t="Emails">{(emails as { email_norm: string }[]).map((e) => e.email_norm).join(", ") || "—"}</Dato>
          <Dato t="Mobiles">{(telefonos as { telefono_norm: string }[]).map((t) => t.telefono_norm).join(", ") || "—"}</Dato>
          <Dato t="Member card">{(tarjetas as { num_tarjeta: string }[]).map((t) => t.num_tarjeta).join(", ") || "—"}</Dato>
          <Dato t="Stage (rule)">{ETAPAS[l.etapa]?.texto} · {ETAPAS[l.etapa]?.regla}</Dato>
          <Dato t="Purchases">{l.compras} in total · {l.compras_6m} in the last 6 months</Dato>
          <Dato t="Total spend">{euros(l.importe_total)}</Dato>
          <Dato t="Last purchase">{dia(l.ultima_compra)}</Dato>
          <Dato t="Last activity">{dia(l.ultima_actividad)}{l.dias_sin_actividad !== null && ` · ${l.dias_sin_actividad} days ago`}</Dato>
          <Dato t="Events attended">{l.eventos_asistidos}</Dato>
        </dl>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Contact consent</h2>
        <p className="mb-2 text-sm">
          Current:{" "}
          {(["email", "sms"] as const).map((c) => {
            const p = (permisos as { canal: string; estado: string; fecha: string }[]).find((x) => x.canal === c);
            return <span key={c} className="mr-4">{c === "email" ? "Email" : "SMS"}: <strong>{p ? `${bd(p.estado)} (${dia(p.fecha)})` : "never given"}</strong></span>;
          })}
        </p>
        <p className="text-xs text-zinc-500">
          Only an explicit “yes” counts: the newsletter box when signing up on the website (email) or the alerts box when
          registering for an event (SMS). Without consent, the person is not included in any audience.
        </p>
        {(historial as unknown[]).length > 0 && (
          <ul className="mt-2 list-inside list-disc text-xs text-zinc-700">
            {(historial as { consentimiento_id: number; canal: string; estado: string; origen: string; fecha: string; fila_origen_id: string }[]).map((h) => (
              <li key={h.consentimiento_id}>{dia(h.fecha)} · {h.canal} {bd(h.estado)} · via {bd(h.origen)} (row {h.fila_origen_id})</li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">History ({momentos.size})</h2>
        <ol className="space-y-1 text-sm">
          {[...momentos.values()].map((m, k) => (
            <li key={k} className="flex flex-wrap gap-x-3 border-b border-stone-100 py-1">
              <span className="w-40 shrink-0 text-zinc-600">{momento(m.fecha)}</span>
              <span className="w-36 shrink-0 font-medium">{TIPOS[m.tipo]}</span>
              <span className="flex-1">{m.detalle.join(" · ")}</span>
              {m.importe > 0 && <span>{euros(m.importe)}</span>}
              <span className="text-xs text-zinc-600" title={FUENTES[m.fuente]}>{m.ref}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-1 font-semibold">Sources merged into this record ({filasEnlace.length} rows)</h2>
        <p className="mb-2 text-xs text-zinc-500">
          Each source row and the rule that linked it to this person. “Original value” is what arrived, before cleaning.{" "}
          <Link href="/identity" className="underline">See the full rule</Link>.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-stone-100 text-left text-zinc-600">
              <tr><th className="px-2 py-1">Source</th><th className="px-2 py-1">Row</th><th className="px-2 py-1">Original value</th><th className="px-2 py-1">Pass</th><th className="px-2 py-1">Rule</th><th className="px-2 py-1">Confidence</th></tr>
            </thead>
            <tbody>
              {filasEnlace.map((e) => {
                const o = originales.get(`${e.fuente}:${e.fila_origen_id}`);
                return (
                  <tr key={`${e.fuente}:${e.fila_origen_id}`} className={`border-t border-stone-100 ${e.revisar ? "bg-orange-50" : ""}`}>
                    <td className="px-2 py-1">{FUENTES[e.fuente]}</td>
                    <td className="px-2 py-1 font-mono">{e.fila_origen_id}</td>
                    <td className="px-2 py-1 font-mono text-zinc-600">{o ? ORIGEN[e.fuente].cols.map((c) => o[c]).filter(Boolean).join(" · ") : ""}</td>
                    <td className="px-2 py-1 text-center">{e.pasada}</td>
                    <td className="px-2 py-1">{PASADAS[e.pasada].texto}{e.lector_id !== l.lector_id && <span className="text-zinc-500"> (via {codigo(e.lector_id)})</span>}</td>
                    <td className="px-2 py-1">{PASADAS[e.pasada].confianza}{e.revisar && " · ⚑"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {((fusiones as unknown[]).length > 0 || (cola as unknown[]).length > 0) && (
        <section className="rounded border border-orange-200 bg-orange-50 p-4 text-sm">
          <h2 className="mb-2 font-semibold">To review</h2>
          <ul className="list-inside list-disc space-y-1">
            {(fusiones as { fusion_id: number; absorbido: number; motivo: string; fuente: string; fila_origen_id: string }[]).map((f) => (
              <li key={f.fusion_id}>
                Record {codigo(f.absorbido)} was merged into this one: {bd(f.motivo)} ({FUENTES[f.fuente]}, row {f.fila_origen_id}).
              </li>
            ))}
            {(cola as { revision_id: number; lector_nuevo: number; lector_candidato: number }[]).map((c) => {
              const otra = ids.includes(c.lector_nuevo) ? c.lector_candidato : c.lector_nuevo;
              return (
                <li key={c.revision_id}>
                  Same name as <Link className="underline" href={`/contacts/${otra}`}>{codigo(otra)}</Link>, with no email, mobile or
                  card in common: they have not been merged. Is it the same person?
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Dato({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-zinc-500">{t}</dt>
      <dd>{children}</dd>
    </div>
  );
}
