// Criterios que se pueden combinar en un segmento. La lista blanca de verdad
// está en la base de datos (condicion_segmento, migración 0007): esta es solo
// la versión para la pantalla. Si aquí se añadiera un campo que la base no
// conoce, la base lo rechazaría.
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
  etapa: { tipo: "lista", texto: "Etapa", opciones: ORDEN_ETAPAS.map((e) => ({ valor: e, texto: ETAPAS[e].texto })) },
  compras: { tipo: "numero", texto: "Compras (total)" },
  compras_6m: { tipo: "numero", texto: "Compras en los últimos 6 meses" },
  compras_web: { tipo: "numero", texto: "Compras en la web" },
  compras_tienda: { tipo: "numero", texto: "Compras en tienda" },
  importe_total: { tipo: "numero", texto: "Gasto total", unidad: "€" },
  dias_desde_ultima_compra: { tipo: "numero", texto: "Días desde la última compra", unidad: "días" },
  dias_sin_actividad: { tipo: "numero", texto: "Días sin actividad (compra o evento)", unidad: "días" },
  eventos_asistidos: { tipo: "numero", texto: "Eventos a los que asistió" },
  primera_fuente: { tipo: "lista", texto: "Llegó por primera vez por", opciones: Object.entries(FUENTES).map(([valor, texto]) => ({ valor, texto })) },
  tiene_email: { tipo: "si_no", texto: "Tenemos su email" },
  canal_contacto: { tipo: "lista", texto: "Canal de contacto", opciones: [{ valor: "email", texto: "Email" }, { valor: "sms", texto: "SMS" }] },
};

export const OPERADORES: Record<string, string> = { ">=": "al menos", "<=": "como mucho", "=": "igual a", en: "es", no_en: "no es" };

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
    return `${c.texto} ${OPERADORES[r.op]} ${nombres.join(" o ")}`;
  }
  if (c.tipo === "si_no") return `${c.texto}: ${r.valor ? "sí" : "no"}`;
  return `${c.texto} ${OPERADORES[r.op]} ${r.valor}${c.unidad ? ` ${c.unidad}` : ""}`;
}

// Los dos segmentos del plan de activación (docs/plan-activacion.md)
export const PLAN: { clave: string; nombre: string; para_que: string; def: Definicion }[] = [
  {
    clave: "potenciales",
    nombre: "Potenciales con permiso que nunca han comprado",
    para_que: "Secuencia de conversión: la única audiencia donde un incentivo está justificado (p. ej. una invitación a un club de lectura o a una presentación, en lugar de un descuento).",
    def: { reglas: [{ campo: "etapa", op: "en", valor: ["potencial"] }] },
  },
  {
    clave: "reactivacion",
    nombre: "Con permiso y sin actividad en 9 meses",
    para_que: "Reactivación con final definido: dos mensajes en 30 días (novedades de los géneros que compraba e invitación al próximo evento). Quien no compre ni venga a un evento en 60 días deja de recibir comunicaciones de reactivación durante 12 meses.",
    def: { reglas: [{ campo: "dias_sin_actividad", op: ">=", valor: 270 }] },
  },
];
