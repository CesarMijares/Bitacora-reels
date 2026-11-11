"use client";
import { useActionState } from "react";
import { accionRepublicar, type Res } from "@/app/(app)/acciones";

/** Botón «Volver a publicar»: habilitado solo si la publicación falló o el enlace registrado no es de una publicación. */
export function FormRepublicar({ piezaId, red, redNombre, puede, motivo }: { piezaId: number; red: string; redNombre: string; puede: boolean; motivo: string }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionRepublicar, null);
  return (
    <form action={action} className="republicar">
      <input type="hidden" name="pieza" value={piezaId} />
      <input type="hidden" name="red" value={red} />
      <button className="btn-mini" type="submit" disabled={!puede || pending} title={motivo} aria-label={`Volver a publicar en ${redNombre}`}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5" /></svg>
        {pending ? "Anulando…" : "Volver a publicar"}
      </button>
      {puede && !res && <span className="republicar-motivo">{motivo}</span>}
      {res?.error && <span className="err" role="alert">{res.error}</span>}
      {res?.ok && <span className="ok-mini" role="status">{res.ok}</span>}
    </form>
  );
}
