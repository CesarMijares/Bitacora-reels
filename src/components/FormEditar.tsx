"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { Red, TipoPieza } from "@prisma/client";
import { accionEditarPieza, type Res } from "@/app/(app)/acciones";
import { REDES, esVideo } from "@/lib/etapas";

// Trazabilidad Codex: formulario de edición de título, fecha y redes — 2026-11-03 09:13 America/Guayaquil.
export function FormEditar({
  id, titulo, fecha, redes, tipo,
}: { id: number; titulo: string; fecha: string; redes: Red[]; tipo: TipoPieza }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionEditarPieza, null);
  const video = esVideo(tipo);

  return (
    <form className="panel" action={action} style={{ maxWidth: 760 }}>
      <input type="hidden" name="id" value={id} />
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <div className="field">
        <label htmlFor="e-titulo">Título</label>
        <input id="e-titulo" name="titulo" required minLength={5} maxLength={200} defaultValue={titulo} />
      </div>
      <div className="field">
        <span className="lbl" id="e-redes-label">Redes donde se publica</span>
        <div className="checks" role="group" aria-labelledby="e-redes-label">
          {REDES.map((red) => {
            const disabled = !!red.soloVideo && !video;
            return (
              <span key={red.k}>
                <input type="checkbox" name="redes" id={`e-red-${red.k}`} value={red.k}
                  defaultChecked={redes.includes(red.k)} disabled={disabled} />
                <label htmlFor={`e-red-${red.k}`}>{red.n}</label>
              </span>
            );
          })}
        </div>
        <span className="hint">YouTube Shorts solo admite video.</span>
      </div>
      <div className="field">
        <label htmlFor="e-fecha">Fecha de publicación</label>
        <input id="e-fecha" name="fecha" type="date" required defaultValue={fecha} />
      </div>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="btn" type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
        <Link className="btn ghost" href={`/pieza/${id}`}>Cancelar</Link>
      </div>
    </form>
  );
}
