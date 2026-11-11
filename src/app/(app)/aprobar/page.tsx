import Link from "next/link";
import { SIN_ENLACE, TIPO_N } from "@/lib/etapas";
import { atrasado, fdia, fmt, porAprobar } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { Entregable, RedesChips, cls } from "@/components/ui";
import { FormAprobar, FormAprobarIdeas } from "@/components/FormAprobar";
import { Carrusel } from "@/components/Carrusel";

export const dynamic = "force-dynamic";

export default async function PorAprobar() {
  const u = await socioActual();
  const items = porAprobar(await piezasConEventos());
  const ideas = items.filter((i) => i.et.k === "idea");
  const resto = items.filter((i) => i.et.k !== "idea");

  const Tarjeta = ({ i }: { i: (typeof items)[number] }) => (
    <div className="card" key={i.p.id}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span className={`mono ${atrasado(i.p) ? "late" : ""}`}>Publica {fdia(i.p.fechaPublicacion)}{atrasado(i.p) ? " · atrasada" : ""}</span>
        <span className={`pill ${cls("EN_REVISION")}`}><span className="dot" />{i.et.n}</span>
      </div>
      <h3><Link href={`/pieza/${i.p.id}`} style={{ color: "inherit" }}>{i.p.titulo}</Link></h3>
      <div className="ev-meta">{TIPO_N[i.p.tipo]}{i.p.serie ? ` · ${i.p.serie} ${i.p.parte ?? ""}` : ""} · enviado por {i.envio.usuario.name}, {fmt(i.envio.createdAt, u.zonaHoraria)}</div>
      <div><RedesChips p={i.p} /></div>
      {i.envio.nota && <div className="ev-note">{i.envio.nota}</div>}
      {i.enlace && <Entregable url={i.enlace} />}
      {i.envio.usuarioId === u.id
        ? <p className="hint">Lo mandaste tú a revisión: lo aprueba otro socio.</p>
        : <FormAprobar piezaId={i.p.id} etapa={i.et.k} etapaN={i.et.n} pideEnlace={!i.enlace && !SIN_ENLACE.includes(i.et.k)} />}
    </div>
  );

  return (
    <section>
      <h1>Por aprobar</h1>
      <p className="lead">Lo único que necesita a un socio. Al aprobar, la pieza pasa sola a la siguiente etapa; al rechazar, vuelve con tu nota para que se corrija.</p>
      {!items.length && <p className="empty">No hay nada esperando aprobación.</p>}
      {ideas.length > 0 && (
        <>
          <h2>Ideas propuestas ({ideas.length})</h2>
          <div className="panel" style={{ marginBottom: 12 }}><FormAprobarIdeas ids={ideas.filter((i) => i.envio.usuarioId !== u.id).map((i) => i.p.id)} /></div>
          <Carrusel etiqueta="Ideas propuestas">{ideas.map((i) => <Tarjeta key={i.p.id} i={i} />)}</Carrusel>
        </>
      )}
      {resto.length > 0 && (
        <>
          <h2>Guiones, videos y diseños ({resto.length})</h2>
          <Carrusel etiqueta="Guiones, videos y diseños">{resto.map((i) => <Tarjeta key={i.p.id} i={i} />)}</Carrusel>
        </>
      )}
    </section>
  );
}
