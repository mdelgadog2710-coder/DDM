// Textos y formatos de la interfaz (todo en un sitio para que sea coherente)

// Identificador propio del CRM: "CRM-00123". Es el lector_id que crea la base;
// nunca es un email, teléfono ni dato de ninguna fuente.
export const codigo = (id: number | string) => `CRM-${String(id).padStart(5, "0")}`;

export const ETAPAS: Record<string, { texto: string; regla: string; color: string }> = {
  potencial: { texto: "Potencial", regla: "0 compras", color: "bg-sky-100 text-sky-900" },
  nuevo: { texto: "Nuevo", regla: "1 compra hace menos de 5 meses", color: "bg-emerald-100 text-emerald-900" },
  habitual: { texto: "Habitual", regla: "3 o más compras en los últimos 6 meses", color: "bg-green-200 text-green-950" },
  ocasional: { texto: "Ocasional", regla: "2 o más compras, sin ser habitual ni dormido", color: "bg-amber-100 text-amber-900" },
  desactivado: { texto: "Desactivado", regla: "1 sola compra, hace 5 meses o más", color: "bg-stone-200 text-stone-800" },
  dormido: { texto: "Dormido", regla: "3 o más compras en total y ninguna en 9 meses", color: "bg-rose-100 text-rose-900" },
};
export const ORDEN_ETAPAS = ["potencial", "nuevo", "habitual", "ocasional", "desactivado", "dormido"];

export const FUENTES: Record<string, string> = {
  web_alta: "Web · alta de cuenta",
  web_pedido: "Web · pedido",
  tpv_ticket: "Tienda · caja (tarjeta de socio)",
  evento_inscripcion: "Eventos · inscripción",
};

export const PASADAS: Record<number, { texto: string; confianza: string; accion: string }> = {
  1: { texto: "Mismo email", confianza: "Alta", accion: "Se une sola" },
  2: { texto: "Misma tarjeta de socio o mismo móvil", confianza: "Alta", accion: "Se une sola" },
  3: { texto: "Mismo móvil con otro email, o la fila une dos fichas", confianza: "Media", accion: "Se une y se marca para revisar" },
  4: { texto: "Solo coincide el nombre", confianza: "Baja", accion: "NO se une: ficha nueva y cola de revisión" },
  5: { texto: "Nada coincide", confianza: "—", accion: "Ficha nueva" },
};

export const TIPOS: Record<string, string> = {
  alta_web: "Alta en la web",
  compra_web: "Compra web",
  compra_tienda: "Compra en tienda",
  asistencia_evento: "Asistió a evento",
};

const fmtDia = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "short", year: "numeric" });
const fmtHora = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
// Una fecha sin hora ("2026-11-30") se muestra tal cual, sin pasar por zonas horarias
export const dia = (v: string | null) => (!v ? "—" : /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDia.format(new Date(`${v}T12:00:00Z`)) : fmtDia.format(new Date(v)));
export const diaHora = (v: string | null) => (v ? fmtHora.format(new Date(v)) : "—");
export const euros = (v: number | string | null) =>
  v === null ? "—" : new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(v));
export const numero = (v: number) => new Intl.NumberFormat("es-ES").format(v);
export const pct = (a: number, b: number) => (b === 0 ? "—" : `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format((100 * a) / b)} %`);
// Fecha y hora, pero sin «00:00» cuando la fuente solo trae el día (pedidos web, altas)
const fmtHM = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const momento = (v: string | null) => (!v ? "—" : fmtHM.format(new Date(v)) === "00:00" ? dia(v) : diaHora(v));
