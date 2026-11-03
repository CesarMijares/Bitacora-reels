"use client";
import { useActionState } from "react";
import type { AvisoModo } from "@prisma/client";
import { accionPrefs, type Res } from "@/app/(app)/acciones";

export function FormPrefs({ modo, propios, telefono }: { modo: AvisoModo; propios: boolean; telefono: string }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionPrefs, null);
  return (
    <form action={action}>
      <div className="field"><label htmlFor="p-tel">Mi WhatsApp</label><input id="p-tel" name="telefono" defaultValue={telefono} placeholder="+593991234567" /></div>
      <div className="field"><label htmlFor="p-modo">Avisarme de</label>
        <select id="p-modo" name="modo" defaultValue={modo}>
          <option value="TODOS">Todos los cambios</option>
          <option value="TURNO">Solo cuando me toca, aprobaciones y rechazos</option>
          <option value="PAUSA">Pausado</option>
        </select></div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, marginBottom: 14 }}>
        <input type="checkbox" name="propios" defaultChecked={propios} style={{ width: "auto" }} /> Avisarme también de mis propios cambios</label>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <button className="btn" type="submit" disabled={pending}>Guardar</button>
    </form>
  );
}
