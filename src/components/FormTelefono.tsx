"use client";
import { useActionState } from "react";
import { accionTelefonoSocio, type Res } from "@/app/(app)/acciones";

export function FormTelefono({ id, telefono }: { id: string; telefono: string }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionTelefonoSocio, null);
  return (
    <form action={action} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`tel-${id}`}>WhatsApp</label>
      <input id={`tel-${id}`} name="telefono" defaultValue={telefono} placeholder="+573001234567" style={{ flex: "1 1 160px", width: "auto" }} />
      <button className="btn ghost" type="submit" disabled={pending} style={{ padding: "6px 12px" }}>{pending ? "Guardando…" : "Guardar"}</button>
      {res?.error && <span className="err" role="alert" style={{ flexBasis: "100%" }}>{res.error}</span>}
      {res?.ok && <span className="hint" role="status" style={{ flexBasis: "100%", color: "var(--st-listo)" }}>{res.ok}</span>}
    </form>
  );
}
