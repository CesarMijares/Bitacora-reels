import Link from "next/link";
import { db } from "@/lib/db";
import { fdia, fmt, tzNombre } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { espacioActivo, pageIdDe } from "@/lib/espacios";
import { pausadasDe } from "@/lib/espacios-datos";
import { cuentasMeta } from "@/lib/publicar/meta";
import { ytConectado } from "@/lib/publicar/youtube";
import { piezasProgramadas } from "@/lib/publicar";
import { cuandoTexto, horaLocal, horariosDe, zonaDe } from "@/lib/horarios";
import { ttAuditada, ttConectado } from "@/lib/publicar/tiktok";
import { AVISO_SIN_AUDITORIA, leerFicha } from "@/lib/publicar/tiktok-logica";
import { redesDe } from "@/lib/estado";
import { TablaPaginada } from "@/components/Paginado";
import { RedIcono, RedNombre } from "@/components/RedIcono";
import type { Red } from "@prisma/client";

export const dynamic = "force-dynamic";

const ESTADO: Record<string, string> = { PROCESANDO: "Procesando", PUBLICADO: "Publicado", ERROR: "Error", MANUAL: "Subir a mano" };
const CLS: Record<string, string> = { PROCESANDO: "s-En-curso", PUBLICADO: "s-Listo", ERROR: "s-Rechazado", MANUAL: "s-En-revisión" };

function Conexion({ red, k, estado, children }: { red: string; k: Red; estado: "ok" | "no" | "mano" | "error"; children: React.ReactNode }) {
  const txt = { ok: "Conectado", no: "Sin conectar", mano: "A mano", error: "Error" }[estado];
  return (
    <div className={`conex conex-${estado}`}>
      <div className="conex-top">
        <span className="conex-sigla"><RedIcono red={k} size={20} /></span>
        <b>{red}</b>
        <span className="conex-estado"><span className="dot" />{txt}</span>
      </div>
      {children}
    </div>
  );
}

export default async function Publicacion({ searchParams }: { searchParams: Promise<{ yt?: string }> }) {
  const u = await socioActual();
  const { yt: avisoYt } = await searchParams;
  const esp = await espacioActivo();
  const [meta, yt, tt, filas, listas] = await Promise.all([
    cuentasMeta(pageIdDe(esp)).then((c) => ({ ok: true as const, c }), (e) => ({ ok: false as const, error: (e as Error).message })),
    ytConectado(esp.id),
    ttConectado(esp.id),
    db.publicacionRed.findMany({ where: { pieza: { espacioId: esp.id } }, include: { pieza: true }, orderBy: { updatedAt: "desc" }, take: 70 }),
    piezasProgramadas(esp.id),
  ]);
  const tz = zonaDe(esp), horas = horariosDe(esp);
  const proxima = listas.find((p) => p.publicarEn && +p.publicarEn > Date.now())?.publicarEn ?? null;
  const manuales = filas.filter((f) => f.estado === "MANUAL");
  const publicados = filas.filter((f) => f.estado === "PUBLICADO").length;
  const errores = filas.filter((f) => f.estado === "ERROR").length;

  return (
    <section className="pub">
      <header className="pub-cab">
        <div>
          <h1>Publicación automática · {esp.nombre}</h1>
          <p className="lead">Cada video aprobado sale a su hora. Horarios de este espacio: <b>{horas.join(", ")}</b> ({tzNombre(tz)}). {tt ? <>TikTok sale también, si sus datos están confirmados en la ficha{ttAuditada() ? "" : <> (<b>{AVISO_SIN_AUDITORIA.toLowerCase()}</b>)</>}.</> : "TikTok llega como aviso para subirlo a mano."}</p>
        </div>
        <div className="pub-reloj">
          <span className="mono-lbl">Próxima salida</span>
          <b className="mono">{proxima ? horaLocal(proxima, tz) : "—"}</b>
          <small>{proxima ? `${cuandoTexto(proxima, tz).split(" · ")[0]} · ` : ""}{listas.length ? `${listas.length} pieza${listas.length > 1 ? "s" : ""} en cola` : "Nada en cola"}</small>
        </div>
      </header>
      {avisoYt && <p className="ok" role="status">{avisoYt}</p>}

      <div className="conexiones">
        <Conexion red="Instagram" k="INSTAGRAM" estado={pausadasDe(esp).INSTAGRAM ? "error" : !meta.ok ? "error" : meta.c.ig ? "ok" : "no"}>
          <p className="ev-meta">{pausadasDe(esp).INSTAGRAM
            ? <>En pausa: {pausadasDe(esp).INSTAGRAM.motivo}. No se publica ahí (<Link href={`/espacios/${esp.id}#pausa`}>reactivar</Link>).</>
            : meta.ok ? (meta.c.ig ? `@${meta.c.ig}` : "Sin cuenta de Instagram vinculada a la página.") : meta.error}</p>
        </Conexion>
        <Conexion red="Facebook" k="FACEBOOK" estado={meta.ok ? "ok" : "error"}>
          <p className="ev-meta">{meta.ok ? `Página «${meta.c.pagina}»` : meta.error}</p>
        </Conexion>
        <Conexion red="YouTube Shorts" k="YOUTUBE" estado={yt ? "ok" : "no"}>
          <p className="ev-meta">{yt ? `${yt.detalle} · desde ${fmt(yt.actualizado, u.zonaHoraria)}` : "Conecta el canal para publicar Shorts."}</p>
          <a className="btn ghost conex-btn" href={`/api/youtube/conectar?espacio=${esp.id}`}>{yt ? "Volver a conectar" : "Conectar YouTube"}</a>
          <p className="conex-legal">
            Usa los YouTube API Services. Al conectar aceptas los{" "}
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">Términos de YouTube</a> y la{" "}
            <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacidad de Google</a>.{" "}
            <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">Revocar acceso</a> ·{" "}
            <a href="/privacidad">Nuestra privacidad</a>
          </p>
        </Conexion>
        <Conexion red="TikTok" k="TIKTOK" estado={tt ? "ok" : "mano"}>
          <p className="ev-meta">{tt
            ? `${tt.detalle} · desde ${fmt(tt.actualizado, u.zonaHoraria)}`
            : "Sin cuenta conectada: a la hora de publicación llega un WhatsApp y el video y el texto están en la ficha."}</p>
          {tt && !ttAuditada() && <p className="ev-meta"><b>{AVISO_SIN_AUDITORIA}.</b> Cada pieza necesita sus datos de TikTok confirmados en la ficha.</p>}
          <a className="btn ghost conex-btn" href={tt ? `/espacios/${esp.id}#cuentas` : `/api/tiktok/conectar?espacio=${esp.id}`}>{tt ? "Administrar conexión" : "Conectar TikTok"}</a>
          <p className="conex-legal">
            Usa Login Kit y Content Posting API de TikTok. <a href="/privacidad">Nuestra privacidad</a>
          </p>
        </Conexion>
      </div>

      <div className="dos">
        <div className="panel">
          <div className="panel-tit"><h2>En cola</h2><span className="hint">{listas.length}</span></div>
          {listas.length ? (
            <ul className="pub-cola">
              {listas.map((p) => (
                <li key={p.id}><span className="mono">{p.publicarEn ? cuandoTexto(p.publicarEn, tz) : "Sin hora"}</span><Link href={`/pieza/${p.id}`}>{p.titulo}</Link>
                  {tt && redesDe(p).includes("TIKTOK") && !leerFicha(p.tiktok) && !p.publicaciones.some((f) => f.red === "TIKTOK") && <Link className="tag tag-late" href={`/pieza/${p.id}#tiktok`}>TikTok: falta confirmar</Link>}</li>

              ))}
            </ul>
          ) : <p className="empty">Nada pendiente: no hay videos aprobados sin publicar.</p>}
        </div>
        <div className="panel">
          <div className="panel-tit"><h2>Para subir a mano</h2><span className="hint">{manuales.length}</span></div>
          {manuales.length ? (
            <ul className="pub-cola">
              {manuales.map((f) => (
                <li key={f.id}><span className="tag"><RedNombre red={f.red} size={13} /></span><Link href={`/pieza/${f.piezaId}`}>{f.pieza.titulo}</Link><span className="mono hint">{fdia(f.pieza.fechaPublicacion)}</span></li>
              ))}
            </ul>
          ) : <p className="empty">Nada que subir a mano.</p>}
          {manuales.length > 0 && <p className="hint">Abre la ficha, descarga el video, copia el texto y registra el enlace en «Registrar avance».</p>}
        </div>
      </div>

      <div className="panel">
        <div className="panel-tit">
          <h2>Últimos intentos</h2>
          <span className="pub-totales"><span className="pill s-Listo"><span className="dot" />{publicados} publicados</span>{errores > 0 && <span className="pill s-Rechazado"><span className="dot" />{errores} con error</span>}</span>
        </div>
        <TablaPaginada
          etiqueta="últimos intentos"
          cabecera={<thead><tr><th>Pieza</th><th>Red</th><th>Estado</th><th>Detalle</th><th>Actualizado</th></tr></thead>}
          vacio={<tr><td colSpan={5} className="empty">Todavía no hay publicaciones automáticas.</td></tr>}
        >
          {filas.map((f) => (
            <tr key={f.id}>
              <td><Link href={`/pieza/${f.piezaId}`}>{f.pieza.titulo}</Link></td>
              <td><RedNombre red={f.red} /></td>
              <td><span className={`pill ${CLS[f.estado]}`}><span className="dot" />{ESTADO[f.estado]}</span></td>
              <td style={{ minWidth: 200 }}>{f.enlace ? <a className="ev-link" href={f.enlace} target="_blank" rel="noopener noreferrer">ver publicación</a> : f.error ? <span className="err">{f.error}{f.estado === "ERROR" ? ` (intento ${f.intentos} de 3)` : ""}</span> : "—"}</td>
              <td className="mono">{fmt(f.updatedAt, u.zonaHoraria)}</td>
            </tr>
          ))}
        </TablaPaginada>
      </div>
    </section>
  );
}
