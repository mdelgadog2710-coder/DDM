import { ETAPAS } from "@/lib/formato";

export function Etapa({ etapa }: { etapa: string }) {
  const e = ETAPAS[etapa];
  return (
    <span title={e?.regla} className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${e?.color ?? "bg-zinc-100"}`}>
      {e?.texto ?? etapa}
    </span>
  );
}

// Contact consent: which channel can be used (email takes priority over SMS)
export function Permiso({ canal, email, sms }: { canal: string | null; email: boolean; sms: boolean }) {
  if (!canal)
    return (
      <span title="No consent on any reachable channel: not included in any audience" className="inline-block rounded border border-zinc-300 px-2 py-0.5 text-xs text-zinc-500">
        No consent
      </span>
    );
  const otros = canal === "email" && sms ? " (+SMS)" : canal === "sms" && email ? " (+email)" : "";
  return (
    <span title="Channel that would be used to contact them" className="inline-block rounded bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-900">
      ✓ {canal === "email" ? "Email" : "SMS"}
      {otros}
    </span>
  );
}

export function Revisar() {
  return (
    <span title="This record was formed by a medium-confidence rule: a person should review it" className="inline-block rounded bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-900">
      ⚑ Review
    </span>
  );
}

export function Cargando({ texto = "Loading…" }: { texto?: string }) {
  return <p className="animate-pulse py-8 text-sm text-zinc-500">{texto}</p>;
}
