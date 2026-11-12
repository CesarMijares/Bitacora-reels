"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { Red, TipoPieza } from "@prisma/client";
import { accionEditarPieza, type Res } from "@/app/(app)/acciones";
import { FORMATOS, REDES, TIPO_N, esVideo } from "@/lib/etapas";
import { RedNombre } from "@/components/RedIcono";

export type PiezaEditable = {
  id: number; titulo: string; fecha: string; redes: Red[]; tipo: TipoPieza; formato: string;
  medida: number | null; serie: string; carpeta: string; publicadas: Red[];
};

export function FormEditar({ p }: { p: PiezaEditable }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionEditarPieza, null);
  const video = esVideo(p.tipo);
  const formatos = FORMATOS.includes(p.formato) ? FORMATOS : [p.formato, ...FORMATOS];
  return (
    <form className="panel" action={action} style={{ maxWidth: 760 }}>
      <input type="hidden" name="id" value={p.id} />
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <p className="hint" style={{ margin: "0 0 14px" }}>Tipo: {TIPO_N[p.tipo]}. El tipo no se cambia porque de él dependen las etapas; si está mal, crea la pieza de nuevo.</p>
      <div className="field"><label htmlFor="e-titulo">Título</label>
        <input id="e-titulo" name="titulo" required minLength={5} maxLength={200} defaultValue={p.titulo} /></div>
      <div className="field"><span className="lbl" id="e-redes-label">Redes donde se publica</span>
        <div className="checks" role="group" aria-labelledby="e-redes-label">
          {REDES.map((red) => {
            const yaSalio = p.publicadas.includes(red.k);
            const disabled = (!!red.soloVideo && !video) || yaSalio;
            return (
              <span key={red.k}>
                <input type="checkbox" name="redes" id={`e-red-${red.k}`} value={red.k} defaultChecked={p.redes.includes(red.k)} disabled={disabled} />
                <label htmlFor={`e-red-${red.k}`}><RedNombre red={red.k} size={14} nombre={red.n + (yaSalio ? " (publicada)" : "")} /></label>
                {/* Una red ya publicada no se puede quitar: se envía igual aunque el control esté bloqueado */}
                {yaSalio && <input type="hidden" name="redes" value={red.k} />}
              </span>
            );
          })}
        </div>
        <span className="hint">YouTube Shorts solo admite video. Las redes donde ya se publicó no se pueden quitar.</span></div>
      <div className="row2">
        <div className="field"><label htmlFor="e-fecha">Fecha de publicación</label>
          <input id="e-fecha" name="fecha" type="date" required defaultValue={p.fecha} /></div>
        <div className="field"><label htmlFor="e-formato">Formato</label>
          <select id="e-formato" name="formato" defaultValue={p.formato}>{formatos.map((x) => <option key={x}>{x}</option>)}</select></div>
      </div>
      <div className="row2">
        {p.tipo !== "IMAGEN" ? (
          <div className="field"><label htmlFor="e-medida">{video ? "Duración (segundos)" : "Número de láminas"}</label>
            <input id="e-medida" name="medida" type="number" min={1} defaultValue={p.medida ?? undefined} /></div>
        ) : <div />}
        <div className="field"><label htmlFor="e-serie">Serie y parte (opcional)</label>
          <input id="e-serie" name="serie" defaultValue={p.serie} placeholder="Ej.: Radiación 3/3" /></div>
      </div>
      <div className="field"><label htmlFor="e-carpeta">Carpeta de Drive</label>
        <input id="e-carpeta" name="carpeta" type="url" defaultValue={p.carpeta} placeholder="https://drive.google.com/drive/folders/…" /></div>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button className="btn" type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar cambios"}</button>
        <Link className="btn ghost" href={`/pieza/${p.id}`}>Volver a la pieza</Link>
      </div>
    </form>
  );
}
