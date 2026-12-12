import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { supabase, datos } from "@/lib/supabase";
import { codigo, dia, momento, euros, FUENTES, PASADAS, TIPOS, ETAPAS } from "@/lib/formato";
import type { Lector } from "@/lib/tipos";
import { Etapa, Permiso, Revisar, Cargando } from "@/components/insignias";

export default function Page({ params }: PageProps<"/contactos/[id]">) {
  return (
    <>
      <Link href="/contactos" className="text-sm text-zinc-600 underline">← Contactos</Link>
      <Suspense fallback={<Cargando texto="Cargando ficha…" />}>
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

// Lo que llegó en cada fila de origen, antes de limpiar (para ver la normalización)
const ORIGEN: Record<string, { tabla: string; id: string; cols: string[] }> = {
  web_alta: { tabla: "src_web_alta", id: "cuenta_id", cols: ["nombre", "email", "telefono"] },
  web_pedido: { tabla: "src_web_pedido", id: "linea_id", cols: ["email"] },
  tpv_ticket: { tabla: "src_tpv_ticket", id: "linea_id", cols: ["num_tarjeta", "nombre_titular", "telefono_titular"] },
  evento_inscripcion: { tabla: "src_evento_inscripcion", id: "inscripcion_id", cols: ["nombre", "email", "telefono"] },
};

async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  // Si esta ficha fue absorbida por otra, se va a la superviviente
  const raiz = datos<{ raiz: number } | null>(await supabase.from("v_raiz").select("raiz").eq("lector_id", id).maybeSingle());
  if (!raiz) notFound();
  if (raiz.raiz !== id) redirect(`/contactos/${raiz.raiz}?desde=${id}`);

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

  // Valores originales de cada fila enlazada
  const originales = new Map<string, Record<string, string>>();
  await Promise.all(
    Object.entries(ORIGEN).map(async ([fuente, o]) => {
      const claves = filasEnlace.filter((e) => e.fuente === fuente).map((e) => e.fila_origen_id);
      if (!claves.length) return;
      const filas = datos(await supabase.from(o.tabla).select([o.id, ...o.cols].join(",")).in(o.id, claves)) as unknown as Record<string, string>[];
      filas.forEach((f) => originales.set(`${fuente}:${f[o.id]}`, f));
    }),
  );

  // Compras: una línea por transacción (pedido o ticket), con sus libros
  const momentos = new Map<string, { fecha: string; tipo: string; detalle: string[]; importe: number; fuente: string; ref: string }>();
  for (const i of inter as Interaccion[]) {
    const clave = i.transaccion_id ? `${i.tipo}:${i.transaccion_id}` : `${i.tipo}:${i.interaccion_id}`;
    const m = momentos.get(clave) ?? { fecha: i.fecha, tipo: i.tipo, detalle: [], importe: 0, fuente: i.fuente, ref: i.transaccion_id ?? i.fila_origen_id };
    if (i.libro) m.detalle.push(i.libro.titulo);
    else if (i.evento) m.detalle.push(i.evento.titulo);
    else if (i.tipo.startsWith("compra")) m.detalle.push("libro fuera del catálogo");
    m.importe += Number(i.importe_eur ?? 0);
    momentos.set(clave, m);
  }

  return (
    <div className="mt-3 space-y-6">
      <section className="rounded border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-2xl font-semibold">{l.nombre ?? "Sin nombre"}</h1>
          <span className="font-mono text-sm text-zinc-500">{codigo(l.lector_id)}</span>
          <Etapa etapa={l.etapa} />
          <Permiso canal={l.canal_contacto} email={l.permiso_email} sms={l.permiso_sms} />
          {l.revisar && <Revisar />}
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {codigo(l.lector_id)} es el identificador propio del CRM: no cambia aunque la persona cambie de email o de móvil.
        </p>

        <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
          <Dato t="Emails">{(emails as { email_norm: string }[]).map((e) => e.email_norm).join(", ") || "—"}</Dato>
          <Dato t="Móviles">{(telefonos as { telefono_norm: string }[]).map((t) => t.telefono_norm).join(", ") || "—"}</Dato>
          <Dato t="Tarjeta de socio">{(tarjetas as { num_tarjeta: string }[]).map((t) => t.num_tarjeta).join(", ") || "—"}</Dato>
          <Dato t="Etapa (regla)">{ETAPAS[l.etapa]?.texto} · {ETAPAS[l.etapa]?.regla}</Dato>
          <Dato t="Compras">{l.compras} en total · {l.compras_6m} en los últimos 6 meses</Dato>
          <Dato t="Importe total">{euros(l.importe_total)}</Dato>
          <Dato t="Última compra">{dia(l.ultima_compra)}</Dato>
          <Dato t="Última actividad">{dia(l.ultima_actividad)}{l.dias_sin_actividad !== null && ` · hace ${l.dias_sin_actividad} días`}</Dato>
          <Dato t="Eventos a los que asistió">{l.eventos_asistidos}</Dato>
        </dl>
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Permisos de contacto</h2>
        <p className="mb-2 text-sm">
          Vigente:{" "}
          {(["email", "sms"] as const).map((c) => {
            const p = (permisos as { canal: string; estado: string; fecha: string }[]).find((x) => x.canal === c);
            return <span key={c} className="mr-4">{c === "email" ? "Email" : "SMS"}: <strong>{p ? `${p.estado} (${dia(p.fecha)})` : "nunca dado"}</strong></span>;
          })}
        </p>
        <p className="text-xs text-zinc-500">
          Solo cuenta un «sí» explícito: la casilla del boletín al darse de alta en la web (email) o la de avisos al
          inscribirse en un evento (SMS). Sin permiso, la persona no entra en ninguna audiencia.
        </p>
        {(historial as unknown[]).length > 0 && (
          <ul className="mt-2 list-inside list-disc text-xs text-zinc-700">
            {(historial as { consentimiento_id: number; canal: string; estado: string; origen: string; fecha: string; fila_origen_id: string }[]).map((h) => (
              <li key={h.consentimiento_id}>{dia(h.fecha)} · {h.canal} {h.estado} · origen {h.origen} (fila {h.fila_origen_id})</li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Historial ({momentos.size})</h2>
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
        <h2 className="mb-1 font-semibold">Fuentes unidas en esta ficha ({filasEnlace.length} filas)</h2>
        <p className="mb-2 text-xs text-zinc-500">
          Cada fila de origen y la regla que la unió a esta persona. «Dato original» es lo que llegó, antes de limpiarlo.{" "}
          <Link href="/identidad" className="underline">Ver la regla completa</Link>.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-stone-100 text-left text-zinc-600">
              <tr><th className="px-2 py-1">Fuente</th><th className="px-2 py-1">Fila</th><th className="px-2 py-1">Dato original</th><th className="px-2 py-1">Pasada</th><th className="px-2 py-1">Regla</th><th className="px-2 py-1">Confianza</th></tr>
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
                    <td className="px-2 py-1">{PASADAS[e.pasada].texto}{e.lector_id !== l.lector_id && <span className="text-zinc-500"> (vía {codigo(e.lector_id)})</span>}</td>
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
          <h2 className="mb-2 font-semibold">Para revisar</h2>
          <ul className="list-inside list-disc space-y-1">
            {(fusiones as { fusion_id: number; absorbido: number; motivo: string; fuente: string; fila_origen_id: string }[]).map((f) => (
              <li key={f.fusion_id}>
                La ficha {codigo(f.absorbido)} se unió a esta: {f.motivo} ({FUENTES[f.fuente]}, fila {f.fila_origen_id}).
              </li>
            ))}
            {(cola as { revision_id: number; lector_nuevo: number; lector_candidato: number }[]).map((c) => {
              const otra = ids.includes(c.lector_nuevo) ? c.lector_candidato : c.lector_nuevo;
              return (
                <li key={c.revision_id}>
                  Mismo nombre que <Link className="underline" href={`/contactos/${otra}`}>{codigo(otra)}</Link>, sin ningún email, móvil ni
                  tarjeta en común: no se han unido. ¿Es la misma persona?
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
