import Link from "next/link";
import { SIN_ENLACE, TIPO_N } from "@/lib/etapas";
import { atrasado, fdia, fmt, porAprobar } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { Entregable, RedesChips, cls } from "@/components/ui";
import { FormAprobar, FormAprobarIdeas } from "@/components/FormAprobar";
import { Carrusel } from "@/components/Carrusel";
import { GuionPrevia, esGuionJson } from "@/components/GuionPrevia";
import { EntregableLaminas } from "@/components/Laminas";
import { esDeLaminas } from "@/lib/laminas";

export const dynamic = "force-dynamic";

export default async function PorAprobar({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const u = await socioActual();
  const { id } = await searchParams;
  const todos = porAprobar(await piezasConEventos((await espacioActivo()).id));
  // Ideas primero; dentro de cada grupo, lo que se publica antes
  const items = [...todos].sort((a, b) => Number(b.et.k === "idea") - Number(a.et.k === "idea") || +a.p.fechaPublicacion - +b.p.fechaPublicacion);
  const ideasAjenas = items.filter((i) => i.et.k === "idea" && i.envio.usuarioId !== u.id).map((i) => i.p.id);
  const paraMi = items.filter((i) => i.envio.usuarioId !== u.id).length;

  // Seleccionada: la del enlace; si no existe (ya se aprobó), la primera que me toca revisar
  const pedido = items.findIndex((i) => String(i.p.id) === id);
  const idx = pedido >= 0 ? pedido : Math.max(0, items.findIndex((i) => i.envio.usuarioId !== u.id));
  const sel = items[idx];

  return (
    <section className="bandeja">
      <header className="bandeja-cab">
        <div>
          <h1>Por aprobar</h1>
          <p className="lead">Al aprobar, la pieza pasa sola a la siguiente etapa; al rechazar, vuelve con tu nota para que se corrija.</p>
        </div>
        {items.length > 0 && (
          <div className="bandeja-cuenta">
            <span><b className="mono">{items.length}</b> en cola</span>
            <span><b className="mono">{paraMi}</b> te tocan</span>
          </div>
        )}
      </header>

      {!items.length && (
        <div className="panel bandeja-vacia">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
          <p>Bandeja limpia: no hay nada esperando aprobación.</p>
        </div>
      )}

      {items.length > 0 && (
        <>
          {ideasAjenas.length > 1 && <div className="panel bandeja-lote"><FormAprobarIdeas ids={ideasAjenas} /></div>}

          <Carrusel etiqueta="Cola de aprobación" inicial={idx} compacto>
            {items.map((i) => {
              const mia = i.envio.usuarioId === u.id;
              return (
                <Link key={i.p.id} href={`/aprobar?id=${i.p.id}`} scroll={false} className={`cola-item${i === sel ? " sel" : ""}${mia ? " mia" : ""}`} aria-current={i === sel ? "true" : undefined}>
                  <span className="cola-top">
                    <span className={`pill ${cls("EN_REVISION")}`}><span className="dot" />{i.et.n}</span>
                    <span className={`mono cola-fecha${atrasado(i.p) ? " late" : ""}`}>{fdia(i.p.fechaPublicacion)}</span>
                  </span>
                  <b className="cola-titulo">{i.p.titulo}</b>
                  <span className="cola-meta">{TIPO_N[i.p.tipo]} · {mia ? "lo enviaste tú" : i.envio.usuario.name}</span>
                </Link>
              );
            })}
          </Carrusel>

          {sel && (
            <article className="detalle" aria-label={`Revisión de ${sel.p.titulo}`}>
              <div className="panel detalle-cab">
                <div className="detalle-chips">
                  <span className={`pill ${cls("EN_REVISION")}`}><span className="dot" />{sel.et.n} en revisión</span>
                  <span className="tag">{TIPO_N[sel.p.tipo]}</span>
                  {sel.p.serie && <span className="tag">{sel.p.serie} {sel.p.parte ?? ""}</span>}
                  {atrasado(sel.p) && <span className="tag tag-late">Atrasada</span>}
                </div>
                <h2 className="detalle-titulo"><Link href={`/pieza/${sel.p.id}`}>{sel.p.titulo}</Link></h2>
                <div className="detalle-meta">
                  <span>Publica <b className="mono">{fdia(sel.p.fechaPublicacion)}</b></span>
                  <span>Enviado por <b>{sel.envio.usuario.name}</b> · {fmt(sel.envio.createdAt, u.zonaHoraria)}</span>
                  <RedesChips p={sel.p} />
                  <Link className="ev-link" href={`/pieza/${sel.p.id}`}>Abrir ficha →</Link>
                </div>
              </div>

              <div className="detalle-cuerpo">
                <div className="panel detalle-entregable">
                  <span className="mono-lbl">Entregable</span>
                  {sel.envio.nota && <blockquote className="detalle-nota">{sel.envio.nota}</blockquote>}
                  {esDeLaminas(sel.p.tipo) && <EntregableLaminas etapa={sel.et.k} nota={sel.envio.nota} tipo={sel.p.tipo} />}
                  {esDeLaminas(sel.p.tipo) && sel.et.k === "diseno" ? null : sel.enlace
                    ? (esGuionJson(sel.enlace) ? <GuionPrevia url={sel.enlace} /> : <Entregable url={sel.enlace} />)
                    : <p className="hint">{sel.et.k === "idea" ? "Las ideas se aprueban por su título y su nota." : "Todavía no tiene enlace: agrégalo al aprobar."}</p>}
                </div>
                <aside className="panel detalle-decision">
                  <span className="mono-lbl">Tu decisión</span>
                  {sel.envio.usuarioId === u.id
                    ? <p className="hint">Lo mandaste tú a revisión: lo aprueba otro socio.</p>
                    : <FormAprobar key={`${sel.p.id}-${sel.et.k}`} piezaId={sel.p.id} etapa={sel.et.k} etapaN={sel.et.n} pideEnlace={!sel.enlace && !SIN_ENLACE.includes(sel.et.k)} />}
                </aside>
              </div>
            </article>
          )}
        </>
      )}
    </section>
  );
}
