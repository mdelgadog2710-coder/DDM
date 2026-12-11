"use server";
// Acciones del servidor para el constructor de segmentos. Cualquiera puede
// llamarlas (no hay inicio de sesión), así que no confían en lo que reciben:
// la base valida la definición (condicion_segmento) y solo permite leer la
// audiencia con permiso y guardar definiciones, nunca escribir datos de personas.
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
  if (!limpio) return { error: "Ponle un nombre al segmento" };
  const r = await supabase.from("segmento").insert({ nombre: limpio, definicion: def }).select("segmento_id").single();
  if (r.error) return { error: r.error.message };
  return { id: r.data.segmento_id };
}
