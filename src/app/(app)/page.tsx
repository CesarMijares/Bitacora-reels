import Link from "next/link";
import type { Red, TipoPieza } from "@prisma/client";
import { db } from "@/lib/db";
import { ESTADO_N, ETAPAS, REDES, TIPO_N, esVideo } from "@/lib/etapas";
import { actual, atrasado, estadoEtapa, fdia, fmt, quien, redesDe, tzNombre, ultimo } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { Pill, RedesChips, cls } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Tablero({ searchParams }: { searchParams: Promise<{ tipo?: string; red?: string; ver?: string }> }) {
  const u = await socioActual();
  const { tipo, red, ver } = await searchParams;
  const [todas, users] = await Promise.all([piezasConEventos(), db.user.findMany()]);
  const filas = todas.filter((p) =>
    (!tipo || p.tipo === tipo) && (!red || redesDe(p).includes(red as Red)) &&
    (!ver || (ver === "late" ? atrasado(p) : actual(p) !== null)));
  const late = todas.filter((p) => atrasado(p)).length, pub = todas.filter((p) => !actual(p)).length;
  const videos = todas.filter((p) => esVideo(p.tipo)).length;
  return (
    <section>
      <h1>Tablero</h1>
      <p className="lead">
        {todas.length} piezas ({videos} videos, {todas.length - videos} imágenes y carruseles) · {pub} publicadas · {late} {late === 1 ? "atrasada" : "atrasadas"}. Horas en {tzNombre(u.zonaHoraria)}.
      </p>
      <form className="filters" method="get">
        <div className="field"><label htmlFor="tipo">Tipo</label>
          <select id="tipo" name="tipo" defaultValue={tipo ?? ""}><option value="">Todos</option>
            {(Object.keys(TIPO_N) as TipoPieza[]).map((k) => <option key={k} value={k}>{TIPO_N[k]}</option>)}</select></div>
        <div className="field"><label htmlFor="red">Red</label>
          <select id="red" name="red" defaultValue={red ?? ""}><option value="">Todas</option>
            {REDES.map((r) => <option key={r.k} value={r.k}>{r.n}</option>)}</select></div>
        <div className="field"><label htmlFor="ver">Mostrar</label>
          <select id="ver" name="ver" defaultValue={ver ?? ""}><option value="">Todas las piezas</option><option value="late">Solo atrasadas</option><option value="open">Sin publicar</option></select></div>
        <button className="btn ghost" type="submit">Filtrar</button>
      </form>
      <div className="tbl-wrap"><table>
        <thead><tr><th>Publica</th><th>Pieza</th><th>Tipo</th><th>Redes</th><th>Etapas</th><th>Etapa actual</th><th>Responsable</th><th>Último cambio</th></tr></thead>
        <tbody>
          {filas.length ? filas.map((p) => {
            const cur = actual(p), ul = ultimo(p), late = atrasado(p);
            return (
              <tr key={p.id}>
                <td className={`mono ${late ? "late" : ""}`}>{fdia(p.fechaPublicacion)}{late ? " · atrasada" : ""}</td>
                <td className="reel"><Link href={`/pieza/${p.id}`}>{p.titulo}</Link></td>
                <td style={{ whiteSpace: "nowrap" }}>{TIPO_N[p.tipo]}</td>
                <td><RedesChips p={p} /></td>
                <td><span style={{ display: "inline-flex", gap: 4 }}>
                  {ETAPAS[p.tipo].map((et) => { const s = estadoEtapa(p, et.k).s;
                    return <span key={et.k} className={`cell ${cls(s)} ${s === "PENDIENTE" ? "Pendiente" : ""}`} title={`${et.n}: ${ESTADO_N[s]}`} />; })}
                </span></td>
                <td style={{ whiteSpace: "nowrap" }}>{cur ? <>{cur.et.n} <Pill s={cur.s} /></> : <><Pill s="LISTO" texto="Publicada" /></>}</td>
                <td>{quien(p, users)}</td>
                <td className="mono">{ul ? `${fmt(ul.createdAt, u.zonaHoraria)} · ${ul.usuario.name}` : "Sin movimientos"}</td>
              </tr>
            );
          }) : <tr><td colSpan={8} className="empty">Ninguna pieza cumple el filtro.</td></tr>}
        </tbody>
      </table></div>
      <div className="legend">
        {(["PENDIENTE", "EN_CURSO", "EN_REVISION", "LISTO", "RECHAZADO"] as const).map((s) =>
          <span key={s}><span className={`cell ${cls(s)} ${s === "PENDIENTE" ? "Pendiente" : ""}`} />{ESTADO_N[s]}</span>)}
      </div>
      <p className="hint" style={{ marginTop: 6 }}>Redes: IG Instagram · TT TikTok · YT YouTube Shorts · FB Facebook · IN LinkedIn. En verde, las redes donde ya salió.</p>
    </section>
  );
}
