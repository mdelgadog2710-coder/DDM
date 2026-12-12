"use server";
// Server actions for the segment builder. Anyone can call them (there is no
// login), so they do not trust what they receive: the database validates the
// definition (condicion_segmento) and only allows reading the consented audience
// and saving definitions, never writing people's data.
import { supabase } from "@/lib/supabase";
import type { Definicion } from "@/lib/segmentos";

export type Recuento = { total: number; muestra: { lector_id: number; nombre: string | null; etapa: string; canal_contacto: string }[] } | { error: string };

export async function contar(def: Definicion): Promise<Recuento> {
  const r = await supabase
    .rpc("audiencia", { def }, { count: "exact" })
    .select("lector_id, nombre, etapa, canal_contacto")
    .range(0, 9);
  if (r.error) return { error: r.error.message };
  return { total: r.count ?? 0, muestra: (r.data ?? []) as Extract<Recuento, { total: number }>["muestra"] };
}

export async function guardar(nombre: string, def: Definicion): Promise<{ id: number } | { error: string }> {
  const limpio = nombre.trim().slice(0, 80);
  if (!limpio) return { error: "Give the segment a name" };
  const r = await supabase.from("segmento").insert({ nombre: limpio, definicion: def }).select("segmento_id").single();
  if (r.error) return { error: r.error.message };
  return { id: r.data.segmento_id };
}
