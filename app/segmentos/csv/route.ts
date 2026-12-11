// Exporta la audiencia de un segmento a CSV.
// - Usa la MISMA función que el recuento en pantalla (audiencia en la base),
//   así que el número de filas coincide con la cifra mostrada.
// - Solo los campos que necesita una campaña: código, nombre, canal y la
//   dirección de ese canal. Nada de compras, etapas ni el otro dato de contacto.
import type { NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";
import { codigo } from "@/lib/formato";

const celda = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  return /[",\n\r;]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; // también evita fórmulas en Excel
};

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  let def: unknown;
  let nombre = "segmento";
  try {
    if (p.get("id")) {
      const s = await supabase.from("segmento").select("nombre, definicion").eq("segmento_id", Number(p.get("id"))).single();
      if (s.error) return new Response("Segmento no encontrado", { status: 404 });
      def = s.data.definicion;
      nombre = s.data.nombre;
    } else {
      def = JSON.parse(p.get("def") ?? "");
    }
  } catch {
    return new Response("Definición no válida", { status: 400 });
  }

  type Fila = { lector_id: number; nombre: string | null; canal_contacto: string; email: string | null; telefono: string | null };
  const filas: Fila[] = [];
  let total: number | null = null;
  for (let desde = 0; ; desde += 1000) {
    const r = await supabase.rpc("audiencia", { def }, { count: "exact" }).select("lector_id, nombre, canal_contacto, email, telefono").range(desde, desde + 999);
    if (r.error) return new Response(`La base de datos rechaza la definición: ${r.error.message}`, { status: 400 });
    total ??= r.count;
    const trozo = (r.data ?? []) as Fila[];
    filas.push(...trozo);
    if (trozo.length < 1000) break;
  }
  if (filas.length !== total) return new Response("El número de filas no coincide con el recuento; no se exporta", { status: 500 });

  const csv = [
    "codigo,nombre,canal,direccion",
    ...filas.map((f) => [codigo(f.lector_id), f.nombre, f.canal_contacto, f.canal_contacto === "email" ? f.email : f.telefono].map(celda).join(",")),
  ].join("\r\n") + "\r\n";
  const archivo = `${nombre.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "segmento"}-${filas.length}-personas.csv`;
  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${archivo}"`,
      "X-Filas": String(filas.length),
      "Cache-Control": "no-store",
    },
  });
}
