"use client";
import { useActionState, useState } from "react";
import type { TipoPieza } from "@prisma/client";
import { accionNuevaPieza, type Res } from "@/app/(app)/acciones";
import { FORMATOS, REDES, TIPO_N, esVideo } from "@/lib/etapas";
import { RedNombre } from "@/components/RedIcono";

export function FormNueva({ etapasTxt, pausadas = [] }: { etapasTxt: Record<TipoPieza, string>; pausadas?: string[] }) {
  const [res, action, pending] = useActionState<Res, FormData>(accionNuevaPieza, null);
  const [tipo, setTipo] = useState<TipoPieza>("EPISODIO_LARGO");
  const video = esVideo(tipo);
  return (
    <form className="panel" action={action} style={{ maxWidth: 760 }}>
      {res?.ok && <p className="ok" role="status">{res.ok}</p>}
      <div className="field"><label htmlFor="n-titulo">Título</label><input id="n-titulo" name="titulo" placeholder="Ej.: La Casa del Reloj — La casa que nunca duerme" /></div>
      <div className="field"><span className="lbl" id="lbl-tipo">Tipo de pieza</span>
        <div className="checks" role="radiogroup" aria-labelledby="lbl-tipo">
          {(Object.keys(TIPO_N) as TipoPieza[]).map((t) => (
            <span key={t}><input type="radio" name="tipo" id={`nt-${t}`} value={t} checked={tipo === t} onChange={() => setTipo(t)} />
              <label htmlFor={`nt-${t}`}>{TIPO_N[t]}</label></span>))}
        </div>
        <span className="hint">Etapas: {etapasTxt[tipo]}</span></div>
      <div className="field"><span className="lbl" id="lbl-redes">Redes donde se publica</span>
        <div className="checks" role="group" aria-labelledby="lbl-redes">
          {REDES.map((r) => { const pausada = pausadas.includes(r.k); const off = (!!r.soloVideo && !video) || pausada; return (
            <span key={r.k}><input type="checkbox" name="redes" id={`nr-${r.k}`} value={r.k} disabled={off}
              defaultChecked={!pausada && ["INSTAGRAM", "TIKTOK", "FACEBOOK"].includes(r.k)} />
              <label htmlFor={`nr-${r.k}`} title={pausada ? "En pausa en este espacio" : undefined}><RedNombre red={r.k} size={14} nombre={pausada ? `${r.n} (en pausa)` : undefined} /></label></span>); })}
        </div>
        <span className="hint">YouTube solo admite video.</span></div>
      <div className="row2">
        <div className="field"><label htmlFor="n-fecha">Fecha de publicación</label><input id="n-fecha" name="fecha" type="date" /></div>
        <div className="field"><label htmlFor="n-formato">Formato</label>
          <select id="n-formato" name="formato">{FORMATOS.map((f) => <option key={f}>{f}</option>)}</select></div>
      </div>
      <div className="row2">
        {tipo !== "IMAGEN" ? (
          <div className="field"><label htmlFor="n-medida">{video ? "Duración (segundos)" : "Número de láminas"}</label>
            <input id="n-medida" name="medida" type="number" min={1} key={tipo} defaultValue={video ? 60 : 7} /></div>
        ) : <div />}
        <div className="field"><label htmlFor="n-serie">Serie y parte (opcional)</label><input id="n-serie" name="serie" placeholder="Ej.: La Casa del Reloj 1/3" /></div>
      </div>
      {res?.error && <p className="err" role="alert">{res.error}</p>}
      <button className="btn" type="submit" disabled={pending}>{pending ? "Agregando…" : "Agregar al calendario"}</button>
    </form>
  );
}
