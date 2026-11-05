import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ESTADO_N, ETAPAS, TIPO_N, esVideo, redN } from "@/lib/etapas";
import { actual, atrasado, estadoEtapa, fdia, fmt, pubInfo, quien, redesDe, registradoDespues } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { Pill, RedesChips, Timeline, cls } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const u = await socioActual();
  const { id } = await params;
  const p = await db.pieza.findUnique({ where: { id: Number(id) }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, cambios: { include: { usuario: true }, orderBy: { createdAt: "desc" } } } });
  if (!p) notFound();
  const users = await db.user.findMany();
  const cur = actual(p), late = atrasado(p), I = pubInfo(p);
  const medida = esVideo(p.tipo) ? `${p.duracionSeg} s` : p.tipo === "CARRUSEL" ? `${p.laminas} láminas` : "1 imagen";
  return (
    <section className="grid2">
      <div className="panel" style={{ minWidth: 0 }}>
        <h1>{p.titulo}</h1>
        <div className="stages">
          {ETAPAS[p.tipo].map((et) => { const s = estadoEtapa(p, et.k).s; return <span key={et.k} className={`pill ${cls(s)}`}><span className="dot" />{et.n}</span>; })}
        </div>
        <h2>Bitácora</h2>
        <Timeline p={p} eventos={[...p.eventos].reverse()} tz={u.zonaHoraria} />
        {p.cambios.length > 0 && (
          <>
            <h2 style={{ marginTop: 24 }}>Cambios en los datos</h2>
            <ul className="timeline">
              {p.cambios.map((c) => (
                <li key={c.id} className="s-En-curso">
                  <div className="when">{fmt(c.createdAt, u.zonaHoraria)}</div>
                  <div className="rail"><i /></div>
                  <div>
                    <div className="ev-head">{c.campo}</div>
                    <div className="ev-meta">{c.usuario.name}</div>
                    <div className="ev-note">{c.antes ?? "(vacío)"} → {c.despues ?? "(vacío)"}</div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div className="panel" style={{ minWidth: 0 }}>
        <h2>Datos de la pieza</h2>
        <dl className="kv">
          <dt>Publica</dt><dd className={late ? "late" : ""}>{fdia(p.fechaPublicacion)} {p.fechaPublicacion.getUTCFullYear()}{late ? " · atrasada" : ""}</dd>
          <dt>Tipo</dt><dd>{TIPO_N[p.tipo]}</dd>
          <dt>Redes</dt><dd><RedesChips p={p} /></dd>
          <dt>Formato</dt><dd>{p.formato} · {medida}</dd>
          {p.serie && <><dt>Serie</dt><dd>{p.serie} · parte {p.parte}</dd></>}
          <dt>Etapa actual</dt><dd>{cur ? `${cur.et.n} · ${ESTADO_N[cur.s]}` : "Publicada"}</dd>
          <dt>Responsable</dt><dd>{quien(p, users)}</dd>
          <dt>Carpeta</dt><dd>{p.carpetaDrive ? <a className="ev-link" href={p.carpetaDrive} target="_blank" rel="noopener noreferrer">Abrir en Drive</a> : "Sin carpeta aún"}</dd>
        </dl>
        <h2 style={{ margin: "22px 0 4px" }}>Publicación por red</h2>
        {redesDe(p).map((k) => { const i = I[k]; const reg = i && !i.correcciones.length ? registradoDespues(i.orig, u.zonaHoraria) : null; return (
          <div className="redrow" key={k}><b>{redN(k)}</b>{i ? <Pill s="LISTO" texto="Publicado" /> : <Pill s="PENDIENTE" />}
            <span className="ev-meta">{i ? <>{fmt(i.cuando, u.zonaHoraria)}{reg ? ` (registrado ${reg})` : ""} · {i.orig.usuario.name} · <a className="ev-link" href={i.enlace || "#"} target="_blank" rel="noopener noreferrer">ver publicación</a>
              {i.correcciones.length > 0 && <> · corregido por {i.ultimo.usuario.name}, {fmt(i.ultimo.createdAt, u.zonaHoraria)}</>}
              {" · "}<Link className="ev-link" href={`/pieza/${p.id}/corregir?red=${k}`}>corregir</Link></> : "Sin publicar"}</span></div>); })}
        {/* Trazabilidad Codex: accesos a edición y registro desde la ficha — 2026-11-03 09:13 America/Guayaquil. */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18 }}>
          <Link className="btn ghost" href={`/pieza/${p.id}/editar`}>Editar pieza</Link>
          <Link className="btn ghost" href={`/registrar?pieza=${p.id}`}>Registrar avance de esta pieza</Link>
        </div>
      </div>
    </section>
  );
}
