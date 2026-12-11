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

// Los dos segmentos del plan de activación (docs/decisiones.md §6)
export const PLAN: { clave: string; nombre: string; para_que: string; def: Definicion }[] = [
  {
    clave: "potenciales",
    nombre: "Potenciales con permiso que nunca han comprado",
    para_que: "Secuencia de conversión: la única audiencia donde un incentivo está justificado (p. ej. una invitación a un club de lectura o a una presentación, en lugar de un descuento).",
    def: { reglas: [{ campo: "etapa", op: "en", valor: ["potencial"] }] },
  },
  {
    clave: "solo-tienda",
    nombre: "Solo compran en tienda y no tenemos su email",
    para_que: "Captación de identidad: SMS invitando a darse de alta con email a cambio de algo (avisos de novedades de sus sagas). Quien no tiene permiso no aparece: con esas personas solo se puede hablar en caja.",
    def: { reglas: [{ campo: "compras_tienda", op: ">=", valor: 1 }, { campo: "compras_web", op: "=", valor: 0 }, { campo: "tiene_email", op: "=", valor: false }] },
  },
];
