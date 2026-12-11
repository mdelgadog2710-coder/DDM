// Forma de una fila de la vista v_lector (una por persona, ya resuelta)
export type Lector = {
  lector_id: number;
  nombre: string | null;
  email: string | null;
  n_emails: number;
  telefono: string | null;
  n_telefonos: number;
  tarjeta: string | null;
  n_fuentes: number;
  n_filas: number;
  revisar: boolean;
  n_fusiones: number;
  compras: number;
  compras_6m: number;
  importe_total: number;
  ultima_compra: string | null;
  ultima_actividad: string | null;
  eventos_asistidos: number;
  dias_sin_actividad: number | null;
  etapa: string;
  permiso_email: boolean;
  permiso_sms: boolean;
  canal_contacto: "email" | "sms" | null;
};
