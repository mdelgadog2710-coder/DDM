// Interface labels and formats (all in one place so they stay consistent).
// The keys (potencial, web_alta…) are the values stored in the database and do not change;
// only the text shown on screen is in English.

// The CRM's own identifier: "CRM-00123". It is the lector_id created by the database;
// it is never an email, phone number or any value from a source system.
export const codigo = (id: number | string) => `CRM-${String(id).padStart(5, "0")}`;

export const ETAPAS: Record<string, { texto: string; regla: string; color: string }> = {
  potencial: { texto: "Prospect", regla: "0 purchases", color: "bg-sky-100 text-sky-900" },
  nuevo: { texto: "New", regla: "1 purchase less than 5 months ago", color: "bg-emerald-100 text-emerald-900" },
  habitual: { texto: "Regular", regla: "3 or more purchases in the last 6 months", color: "bg-green-200 text-green-950" },
  ocasional: { texto: "Occasional", regla: "2 or more purchases, neither regular nor dormant", color: "bg-amber-100 text-amber-900" },
  desactivado: { texto: "Lapsed", regla: "Only 1 purchase, 5 or more months ago", color: "bg-stone-200 text-stone-800" },
  dormido: { texto: "Dormant", regla: "3 or more purchases in total and none in 9 months", color: "bg-rose-100 text-rose-900" },
};
export const ORDEN_ETAPAS = ["potencial", "nuevo", "habitual", "ocasional", "desactivado", "dormido"];

export const FUENTES: Record<string, string> = {
  web_alta: "Web · account sign-up",
  web_pedido: "Web · order",
  tpv_ticket: "Shop · till (member card)",
  evento_inscripcion: "Events · registration",
};

export const PASADAS: Record<number, { texto: string; confianza: string; accion: string }> = {
  1: { texto: "Same email", confianza: "High", accion: "Merged automatically" },
  2: { texto: "Same member card or same mobile", confianza: "High", accion: "Merged automatically" },
  3: { texto: "Same mobile with a different email, or the row links two records", confianza: "Medium", accion: "Merged and flagged for review" },
  4: { texto: "Only the name matches", confianza: "Low", accion: "NOT merged: new record and review queue" },
  5: { texto: "Nothing matches", confianza: "—", accion: "New record" },
};

export const TIPOS: Record<string, string> = {
  alta_web: "Web sign-up",
  compra_web: "Web purchase",
  compra_tienda: "Shop purchase",
  asistencia_evento: "Attended event",
};

// Values stored in the database in Spanish, translated only for display
export const TEXTOS_BD: Record<string, string> = {
  otorgado: "granted",
  retirado: "withdrawn",
  pendiente: "pending",
  fusionado: "merged",
  descartado: "dismissed",
  envio: "receives alert",
  control: "control group",
  web: "web sign-up form",
  evento: "event registration form",
  "la fila trae el email de una ficha y el teléfono de otra": "the row carries one record's email and another record's phone",
};
export const bd = (v: string) => TEXTOS_BD[v] ?? v;

const LOCALE = "en-GB";
const fmtDia = new Intl.DateTimeFormat(LOCALE, { timeZone: "Europe/Madrid", day: "2-digit", month: "short", year: "numeric" });
const fmtHora = new Intl.DateTimeFormat(LOCALE, { timeZone: "Europe/Madrid", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
// A date without a time ("2026-11-30") is shown as is, without going through time zones
export const dia = (v: string | null) => (!v ? "—" : /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDia.format(new Date(`${v}T12:00:00Z`)) : fmtDia.format(new Date(v)));
export const diaHora = (v: string | null) => (v ? fmtHora.format(new Date(v)) : "—");
export const euros = (v: number | string | null) =>
  v === null ? "—" : new Intl.NumberFormat(LOCALE, { style: "currency", currency: "EUR" }).format(Number(v));
export const numero = (v: number) => new Intl.NumberFormat(LOCALE).format(v);
export const pct = (a: number, b: number) => (b === 0 ? "—" : `${new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format((100 * a) / b)}%`);
// Date and time, but without "00:00" when the source only has the day (web orders, sign-ups)
const fmtHM = new Intl.DateTimeFormat(LOCALE, { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const momento = (v: string | null) => (!v ? "—" : fmtHM.format(new Date(v)) === "00:00" ? dia(v) : diaHora(v));
