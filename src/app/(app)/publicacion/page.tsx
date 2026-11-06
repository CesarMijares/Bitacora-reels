import Link from "next/link";
import { db } from "@/lib/db";
import { redN } from "@/lib/etapas";
import { fdia, fmt } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { cuentasMeta } from "@/lib/publicar/meta";
import { ytConectado } from "@/lib/publicar/youtube";
import { piezasParaPublicar } from "@/lib/publicar";

export const dynamic = "force-dynamic";

const ESTADO: Record<string, string> = { PROCESANDO: "Procesando", PUBLICADO: "Publicado", ERROR: "Error", MANUAL: "Subir a mano" };
const CLS: Record<string, string> = { PROCESANDO: "s-En-curso", PUBLICADO: "s-Listo", ERROR: "s-Rechazado", MANUAL: "s-En-revisión" };

export default async function Publicacion({ searchParams }: { searchParams: Promise<{ yt?: string }> }) {
  const u = await socioActual();
  const { yt: avisoYt } = await searchParams;
  const [meta, yt, filas, listas] = await Promise.all([
    cuentasMeta().then((c) => ({ ok: true as const, c }), (e) => ({ ok: false as const, error: (e as Error).message })),
    ytConectado(),
    db.publicacionRed.findMany({ include: { pieza: true }, orderBy: { updatedAt: "desc" }, take: 40 }),
    piezasParaPublicar(),
  ]);
  const manuales = filas.filter((f) => f.estado === "MANUAL");
  return (
    <section>
      <h1>Publicación automática</h1>
      <p className="lead">Todos los días a las 19:00 (hora de Ecuador) se publican las piezas con el video final aprobado y fecha de hoy o anterior. Instagram, Facebook y YouTube salen solos; TikTok llega como aviso para subirlo a mano.</p>
      {avisoYt && <p className="ok" role="status">{avisoYt}</p>}

      <div className="cards" style={{ marginBottom: 24 }}>
        <div className="card"><h3>Instagram y Facebook</h3>
          {meta.ok
            ? <p className="ev-meta">Conectado: página «{meta.c.pagina}»{meta.c.ig ? ` · Instagram @${meta.c.ig}` : " · sin Instagram vinculado"}</p>
            : <p className="err">{meta.error}</p>}
        </div>
        <div className="card"><h3>YouTube</h3>
          {yt ? <p className="ev-meta">Conectado: {yt.detalle} (desde {fmt(yt.actualizado, u.zonaHoraria)})</p> : <p className="ev-meta">Sin conectar.</p>}
          <a className="btn ghost" href="/api/youtube/conectar" style={{ textAlign: "center", textDecoration: "none" }}>{yt ? "Volver a conectar" : "Conectar YouTube"}</a>
        </div>
        <div className="card"><h3>TikTok</h3>
          <p className="ev-meta">A mano hasta que TikTok apruebe la auditoría de la app. A las 19:00 llega un WhatsApp; el video y el texto están en la ficha.</p>
        </div>
      </div>

      {manuales.length > 0 && (
        <>
          <h2>Para subir a mano</h2>
          <ul className="timeline" style={{ marginBottom: 24 }}>
            {manuales.map((f) => (
              <li key={f.id} className="s-En-revisión"><div className="when">{fdia(f.pieza.fechaPublicacion)}</div><div className="rail"><i /></div>
                <div><div className="ev-head">{redN(f.red)} · <Link href={`/pieza/${f.piezaId}`}>{f.pieza.titulo}</Link></div>
                  <div className="ev-meta">Abre la ficha, descarga el video, copia el texto y registra el enlace en «Registrar avance».</div></div></li>
            ))}
          </ul>
        </>
      )}

      <h2>Hoy en cola ({listas.length})</h2>
      {listas.length ? <ul style={{ margin: "0 0 24px", paddingLeft: 18 }}>{listas.map((p) => <li key={p.id}><Link href={`/pieza/${p.id}`}>{p.titulo}</Link> · {fdia(p.fechaPublicacion)}</li>)}</ul>
        : <p className="empty" style={{ marginBottom: 24 }}>Nada pendiente: no hay videos aprobados con fecha de hoy o anterior sin publicar.</p>}

      <h2>Últimos intentos</h2>
      <div className="tbl-wrap">
        <table>
          <thead><tr><th>Pieza</th><th>Red</th><th>Estado</th><th>Detalle</th><th>Actualizado</th></tr></thead>
          <tbody>
            {filas.length ? filas.map((f) => (
              <tr key={f.id}>
                <td><Link href={`/pieza/${f.piezaId}`}>{f.pieza.titulo}</Link></td>
                <td>{redN(f.red)}</td>
                <td><span className={`pill ${CLS[f.estado]}`}><span className="dot" />{ESTADO[f.estado]}</span></td>
                <td style={{ minWidth: 200 }}>{f.enlace ? <a className="ev-link" href={f.enlace} target="_blank" rel="noopener noreferrer">ver publicación</a> : f.error ? <span className="err">{f.error}{f.estado === "ERROR" ? ` (intento ${f.intentos} de 3)` : ""}</span> : "—"}</td>
                <td className="mono">{fmt(f.updatedAt, u.zonaHoraria)}</td>
              </tr>
            )) : <tr><td colSpan={5} className="empty">Todavía no hay publicaciones automáticas.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}
