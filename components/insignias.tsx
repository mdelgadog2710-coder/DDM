import { ETAPAS } from "@/lib/formato";

export function Etapa({ etapa }: { etapa: string }) {
  const e = ETAPAS[etapa];
  return (
    <span title={e?.regla} className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${e?.color ?? "bg-zinc-100"}`}>
      {e?.texto ?? etapa}
    </span>
  );
}

// Permiso de contacto: qué canal se puede usar (email tiene prioridad sobre SMS)
export function Permiso({ canal, email, sms }: { canal: string | null; email: boolean; sms: boolean }) {
  if (!canal)
    return (
      <span title="Sin permiso en ningún canal alcanzable: no entra en ninguna audiencia" className="inline-block rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-500">
        Sin permiso
      </span>
    );
  const otros = canal === "email" && sms ? " (+SMS)" : canal === "sms" && email ? " (+email)" : "";
  return (
    <span title="Canal que se usaría para contactar" className="inline-block rounded bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-900">
      ✓ {canal === "email" ? "Email" : "SMS"}
      {otros}
    </span>
  );
}

export function Revisar() {
  return (
    <span title="La ficha se formó con una regla de confianza media: conviene que una persona la revise" className="inline-block rounded bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-900">
      ⚑ Revisar
    </span>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return <p className="animate-pulse py-8 text-sm text-zinc-500">{texto}</p>;
}
