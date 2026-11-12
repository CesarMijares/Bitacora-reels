"use client";
import { useActionState } from "react";
import { accionPaginaFacebook } from "@/app/(app)/espacios/acciones";
import type { Res } from "@/app/(app)/acciones";

type Pag = { id: string; nombre: string; ig: string | null; en: string | null };

/** Elige qué página de Facebook (y su Instagram) usa el espacio, entre las que administra bitacora-bot. */
export function FormPaginaFb({ espacioId, actual, paginas }: { espacioId: number; actual: string | null; paginas: Pag[] }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionPaginaFacebook, null);
  return (
    <form action={action} className="esp-fb">
      <input type="hidden" name="id" value={espacioId} />
      <label className="lbl" htmlFor="e-pagina">Página de Facebook</label>
      <div className="esp-fb-fila">
        <select id="e-pagina" name="pageId" defaultValue={actual ?? ""}>
          <option value="">Sin página</option>
          {paginas.map((p) => (
            <option key={p.id} value={p.id} disabled={!!p.en}>{p.nombre}{p.ig ? ` · @${p.ig}` : " · sin Instagram"}{p.en ? ` (en ${p.en})` : ""}</option>
          ))}
        </select>
        <button className="btn-mini" type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar"}</button>
      </div>
      {res?.ok && <p className="ok-mini" role="status">{res.ok}</p>}
      {res?.error && <p className="err" role="alert">{res.error}</p>}
    </form>
  );
}
