"use client";
import { useActionState } from "react";
import { accionRegistrarWhatsApp, type Res } from "@/app/(app)/acciones";

/** Botón de una sola vez para registrar el número de la Bitácora en WhatsApp Cloud (error 133010). */
export function FormRegistrarWhatsApp() {
  const [res, action, pending] = useActionState<Res, FormData>(accionRegistrarWhatsApp, null);
  return (
    <form action={action} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
      <div className="field" style={{ margin: 0 }}>
        <label htmlFor="wa-pin">PIN de 6 dígitos (verificación en dos pasos)</label>
        <input id="wa-pin" name="pin" inputMode="numeric" pattern="\d{6}" maxLength={6} required placeholder="000000" style={{ width: 140 }} />
      </div>
      <button className="btn ghost" type="submit" disabled={pending}>{pending ? "Registrando…" : "Registrar número"}</button>
      {res?.error && <p className="err" role="alert" style={{ flexBasis: "100%", margin: 0 }}>{res.error}</p>}
      {res?.ok && <p className="ok" role="status" style={{ flexBasis: "100%", margin: 0 }}>{res.ok}</p>}
    </form>
  );
}
