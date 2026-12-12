// Criteria that can be combined in a segment. The real whitelist lives in the
// database (condicion_segmento, migration 0007): this is only the on-screen
// version. If a field the database does not know were added here, the database
// would reject it.
import { ETAPAS, ORDEN_ETAPAS, FUENTES } from "./formato";

export type Regla =
  | { campo: string; op: ">=" | "<=" | "="; valor: number }
  | { campo: string; op: "en" | "no_en"; valor: string[] }
  | { campo: string; op: "="; valor: boolean };
export type Definicion = { reglas: Regla[] };

type Campo =
  | { tipo: "numero"; texto: string; unidad?: string }
  | { tipo: "lista"; texto: string; opciones: { valor: string; texto: string }[] }
  | { tipo: "si_no"; texto: string };

export const CAMPOS: Record<string, Campo> = {
  etapa: { tipo: "lista", texto: "Stage", opciones: ORDEN_ETAPAS.map((e) => ({ valor: e, texto: ETAPAS[e].texto })) },
  compras: { tipo: "numero", texto: "Purchases (total)" },
  compras_6m: { tipo: "numero", texto: "Purchases in the last 6 months" },
  compras_web: { tipo: "numero", texto: "Web purchases" },
  compras_tienda: { tipo: "numero", texto: "Shop purchases" },
  importe_total: { tipo: "numero", texto: "Total spend", unidad: "€" },
  dias_desde_ultima_compra: { tipo: "numero", texto: "Days since last purchase", unidad: "days" },
  dias_sin_actividad: { tipo: "numero", texto: "Days without activity (purchase or event)", unidad: "days" },
  eventos_asistidos: { tipo: "numero", texto: "Events attended" },
  primera_fuente: { tipo: "lista", texto: "First arrived through", opciones: Object.entries(FUENTES).map(([valor, texto]) => ({ valor, texto })) },
  tiene_email: { tipo: "si_no", texto: "We have their email" },
  canal_contacto: { tipo: "lista", texto: "Contact channel", opciones: [{ valor: "email", texto: "Email" }, { valor: "sms", texto: "SMS" }] },
};

export const OPERADORES: Record<string, string> = { ">=": "at least", "<=": "at most", "=": "equal to", en: "is", no_en: "is not" };

export function reglaPorDefecto(campo: string): Regla {
  const c = CAMPOS[campo];
  if (c.tipo === "numero") return { campo, op: ">=", valor: 1 };
  if (c.tipo === "lista") return { campo, op: "en", valor: [c.opciones[0].valor] };
  return { campo, op: "=", valor: true };
}

export function describir(r: Regla): string {
  const c = CAMPOS[r.campo];
  if (!c) return `${r.campo} ${r.op} ${JSON.stringify(r.valor)}`;
  if (c.tipo === "lista") {
    const nombres = (r.valor as string[]).map((v) => c.opciones.find((o) => o.valor === v)?.texto ?? v);
    return `${c.texto} ${OPERADORES[r.op]} ${nombres.join(" or ")}`;
  }
  if (c.tipo === "si_no") return `${c.texto}: ${r.valor ? "yes" : "no"}`;
  return `${c.texto} ${OPERADORES[r.op]} ${r.valor}${c.unidad ? ` ${c.unidad}` : ""}`;
}

// The two segments of the activation plan (docs/activation-plan.md)
export const PLAN: { clave: string; nombre: string; para_que: string; def: Definicion }[] = [
  {
    clave: "potenciales",
    nombre: "Consented prospects who have never bought",
    para_que: "Conversion sequence: the only audience where an incentive is justified (e.g. an invitation to a book club or an author talk, rather than a discount).",
    def: { reglas: [{ campo: "etapa", op: "en", valor: ["potencial"] }] },
  },
  {
    clave: "reactivacion",
    nombre: "Consented, no activity in 9 months",
    para_que: "Reactivation with a defined end: two messages in 30 days (new releases in the genres they used to buy and an invitation to the next event). Anyone who neither buys nor comes to an event within 60 days stops receiving reactivation messages for 12 months.",
    def: { reglas: [{ campo: "dias_sin_actividad", op: ">=", valor: 270 }] },
  },
];
