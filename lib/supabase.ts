// Cliente de Supabase con la clave PÚBLICA. Solo puede LEER: las políticas de
// la base (RLS) no dejan escribir con ella, salvo guardar un segmento.
// La clave secreta no existe en este proyecto web.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !clave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

export const supabase = createClient(url, clave, { auth: { persistSession: false } });

// Lanza el error de Supabase en vez de devolver datos vacíos en silencio
export function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
