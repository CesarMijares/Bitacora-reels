"use client";
import { useActionState, useEffect, useState } from "react";
import { accionCreadorTikTok, accionTikTok, type InfoTikTok, type Res } from "@/app/(app)/acciones";
import { AVISO_SIN_AUDITORIA, ENLACE_MARCA, ENLACE_MUSICA, privacidadN, privacidadesPermitidas, type FichaTikTok } from "@/lib/publicar/tiktok-logica";

/**
 * Datos que TikTok exige que el socio elija antes de publicar: privacidad (sin valor por defecto), interacciones
 * (desmarcadas por defecto), contenido comercial y la aceptación. La cuenta y sus opciones se consultan al abrir la sección.
 */
export function FormTikTok({ piezaId, duracionSeg, guardada, confirmada, abierta, fotos = false }: {
  /** `fotos`: imagen o carrusel (modo foto de TikTok): solo se elige «Comentarios». */
  piezaId: number; duracionSeg: number | null; fotos?: boolean; guardada: FichaTikTok | null; confirmada: string | null; abierta: boolean;
}) {
  const [res, action, pending] = useActionState<Res, FormData>(accionTikTok, null);
  const [abierto, setAbierto] = useState(abierta);
  const [info, setInfo] = useState<InfoTikTok | null>(null);
  const [privacidad, setPrivacidad] = useState<string>(guardada?.privacidad ?? "");
  const [comercial, setComercial] = useState(!!guardada?.marca);
  const [propia, setPropia] = useState(!!guardada?.marca?.propia);
  const [terceros, setTerceros] = useState(!!guardada?.marca?.terceros);

  useEffect(() => {
    if (!abierto || info) return;
    let vivo = true;
    accionCreadorTikTok(piezaId).then((r) => { if (vivo) setInfo(r); }, () => { if (vivo) setInfo({ error: "No pude consultar la cuenta de TikTok." }); });
    return () => { vivo = false; };
  }, [abierto, info, piezaId]);

  const c = info && "creador" in info ? info.creador : null;
  const auditada = info && "creador" in info ? info.auditada : false;
  const permitidas = c ? privacidadesPermitidas(c.opciones, auditada) : [];
  const largo = !!c && !!duracionSeg && !!c.maxSeg && duracionSeg > c.maxSeg;
  const faltaMarca = comercial && !propia && !terceros;
  const marcaPrivada = comercial && terceros && privacidad === "SELF_ONLY";
  const etiqueta = !comercial || faltaMarca ? null : terceros ? "Colaboración pagada" : "Contenido promocional";
  const casilla = (name: string, texto: string, off: boolean, marcada: boolean) => (
    <label className={`tt-check${off ? " off" : ""}`} title={off ? "Desactivado en la cuenta de TikTok" : undefined}>
      <input type="checkbox" name={name} defaultChecked={marcada && !off} disabled={off} /> {texto}
    </label>
  );

  return (
    <details className="panel textos" id="tiktok" open={abierto} onToggle={(e) => setAbierto(e.currentTarget.open)}>
      <summary>TikTok · datos para publicar{confirmada ? "" : " (falta confirmar)"}</summary>
      <div style={{ marginTop: 12 }}>
        {!info && <p className="hint" role="status">Consultando la cuenta de TikTok…</p>}
        {info && "error" in info && (
          <>
            <p className="err" role="alert">{info.error}</p>
            <button className="btn-mini" type="button" onClick={() => setInfo(null)}>Reintentar</button>
          </>
        )}
        {c && (
          <form action={action}>
            <input type="hidden" name="pieza" value={piezaId} />
            <div className="tt-cuenta">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.avatar ? <img className="avatar avatar-foto" src={c.avatar} alt="" referrerPolicy="no-referrer" /> : <span className="avatar">{(c.nombre || c.usuario || "T").slice(0, 1)}</span>}
              <span><b>{c.nombre || c.usuario}</b>{c.usuario && <small>@{c.usuario}</small>}</span>
            </div>
            {confirmada && <p className="hint">{confirmada}</p>}
            {largo && <p className="err" role="alert">El video dura {duracionSeg} s y esta cuenta admite hasta {c.maxSeg} s. No se puede programar en TikTok.</p>}

            <div className="field">
              <label htmlFor="tt-priv">Quién puede ver {fotos ? "la publicación" : "el video"}</label>
              <select id="tt-priv" name="privacidad" value={privacidad} onChange={(e) => setPrivacidad(e.target.value)} required>
                <option value="" disabled>Elige una opción…</option>
                {c.opciones.map((o) => {
                  const off = !permitidas.includes(o) || (o === "SELF_ONLY" && comercial && terceros);
                  return <option key={o} value={o} disabled={off}>{privacidadN(o)}{o === "SELF_ONLY" && comercial && terceros ? " (el contenido de marca no puede ser privado)" : ""}</option>;
                })}
              </select>
              {!auditada && <span className="hint tt-aviso">{AVISO_SIN_AUDITORIA}. Mientras tanto la cuenta de TikTok también debe estar en privado.</span>}
            </div>

            <div className="field">
              <span className="lbl" id="tt-int">Permitir a otros</span>
              <div className="tt-checks" role="group" aria-labelledby="tt-int">
                {casilla("comentarios", "Comentarios", c.comentariosOff, !!guardada?.comentarios)}
                {!fotos && casilla("duo", "Dúos", c.duoOff, !!guardada?.duo)}
                {!fotos && casilla("stitch", "Stitch", c.stitchOff, !!guardada?.stitch)}
              </div>
            </div>

            <div className="field">
              <label className="tt-check tt-inter">
                <input type="checkbox" name="comercial" role="switch" checked={comercial} onChange={(e) => setComercial(e.target.checked)} /> Contenido comercial
              </label>
              <span className="hint">Actívalo si la publicación promociona una marca, un producto o un servicio (tuyo o de un tercero).</span>
              {comercial && (
                <div className="tt-checks tt-marca">
                  <label className="tt-check"><input type="checkbox" name="marcaPropia" checked={propia} onChange={(e) => setPropia(e.target.checked)} /> Tu marca</label>
                  <span className="hint">Te promocionas a ti o a tu propio negocio.</span>
                  <label className="tt-check"><input type="checkbox" name="marcaTerceros" checked={terceros} onChange={(e) => setTerceros(e.target.checked)} /> Contenido de marca</label>
                  <span className="hint">Promocionas otra marca o a un tercero. No puede ser privado.</span>
                  {faltaMarca && <span className="err">Marca al menos una: «Tu marca» o «Contenido de marca».</span>}
                  {marcaPrivada && <span className="err">El contenido de marca no puede ser privado: cambia la privacidad.</span>}
                  {etiqueta && <span className="hint">{fotos ? "La publicación" : "El video"} llevará la etiqueta «{etiqueta}».</span>}
                </div>
              )}
            </div>

            <label className="tt-check tt-acepta">
              <input type="checkbox" name="acepta" required />
              <span>
                Al publicar, aceptas {comercial && terceros && <>la <a className="ev-link" href={ENLACE_MARCA} target="_blank" rel="noopener noreferrer">Política de contenido de marca</a> y </>}
                la <a className="ev-link" href={ENLACE_MUSICA} target="_blank" rel="noopener noreferrer">Confirmación de uso de música</a> de TikTok.
              </span>
            </label>

            {res?.error && <p className="err" role="alert">{res.error}</p>}
            {res?.ok && <p className="ok" role="status">{res.ok}</p>}
            <button className="btn ghost" type="submit" disabled={pending || largo || faltaMarca || marcaPrivada || !privacidad}
              title={faltaMarca ? "Indica si el contenido promociona tu marca, contenido de marca o ambos." : undefined}>
              {pending ? "Guardando…" : confirmada ? "Volver a confirmar" : "Confirmar datos de TikTok"}
            </button>
          </form>
        )}
      </div>
    </details>
  );
}
