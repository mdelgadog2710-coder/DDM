// Exports a segment's audience to CSV.
// - Uses the SAME function as the on-screen count (audiencia in the database),
//   so the number of rows matches the figure shown.
// - Only the fields a campaign needs: code, name, channel and the address for
//   that channel. No purchases, stages or the other contact detail.
import type { NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";
import { codigo } from "@/lib/formato";

const celda = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  return /[",\n\r;]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; // also prevents formulas in Excel
};

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  let def: unknown;
  let nombre = "segment";
  try {
    if (p.get("id")) {
      const s = await supabase.from("segmento").select("nombre, definicion").eq("segmento_id", Number(p.get("id"))).single();
      if (s.error) return new Response("Segment not found", { status: 404 });
      def = s.data.definicion;
      nombre = s.data.nombre;
    } else {
      def = JSON.parse(p.get("def") ?? "");
    }
  } catch {
    return new Response("Invalid definition", { status: 400 });
  }

  type Fila = { lector_id: number; nombre: string | null; canal_contacto: string; email: string | null; telefono: string | null };
  const filas: Fila[] = [];
  let total: number | null = null;
  for (let desde = 0; ; desde += 1000) {
    const r = await supabase.rpc("audiencia", { def }, { count: "exact" }).select("lector_id, nombre, canal_contacto, email, telefono").range(desde, desde + 999);
    if (r.error) return new Response(`The database rejects the definition: ${r.error.message}`, { status: 400 });
    total ??= r.count;
    const trozo = (r.data ?? []) as Fila[];
    filas.push(...trozo);
    if (trozo.length < 1000) break;
  }
  if (filas.length !== total) return new Response("The number of rows does not match the count; not exported", { status: 500 });

  const csv = [
    "code,name,channel,address",
    ...filas.map((f) => [codigo(f.lector_id), f.nombre, f.canal_contacto, f.canal_contacto === "email" ? f.email : f.telefono].map(celda).join(",")),
  ].join("\r\n") + "\r\n";
  const archivo = `${nombre.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "segment"}-${filas.length}-people.csv`;
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${archivo}"`,
      "X-Rows": String(filas.length),
      "Cache-Control": "no-store",
    },
  });
}
