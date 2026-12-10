import Link from "next/link";
import { db } from "@/lib/db";
import { TIPO_N } from "@/lib/etapas";
import { actual, fdia, fmt, type PiezaE } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { Pill, RedesChips } from "@/components/ui";
import {
  CANAL_HANDLE,
  CANAL_NOMBRE,
  checklistPublicacionYouTube,
  estadoAutomatizacion,
  proximoHorarioDocumental,
  proximoHorarioPublicacion,
  resumenAutomatizacion,
  type TipoPublicacion,
} from "@/lib/youtube-automation";

export const dynamic = "force-dynamic";

/** Pieza del canal: solo largos y Shorts de YouTube. */
const esPiezaYouTube = (p: PiezaE): p is PiezaE & { tipo: TipoPublicacion } =>
  (p.tipo === "EPISODIO_LARGO" || p.tipo === "SHORT_YT") && actual(p) !== null;

/**
 * Automatizar YouTube — Crónicas del Tiempo.
 * Tablero del canal: espacio, próximos horarios de publicación (CT-CAL-001),
 * piezas EPISODIO_LARGO y SHORT_YT pendientes con su etapa actual, su
 * estado de automatización y su checklist de YouTube.
 * La publicación sigue siendo manual por YouTube Studio; Bitácora solo
 * automatiza la producción y el registro.
 */
export default async function Automatizar() {
  await socioActual();
  const espacio = await db.espacio.findUnique({ where: { slug: "cronicas-del-tiempo" } });
  if (!espacio) {
    return (
      <section>
        <h1>Automatizar YouTube</h1>
        <p className="lead">El espacio «Crónicas del Tiempo» todavía no existe en la base de datos.</p>
        <p className="empty">Se crea solo en el próximo despliegue (prisma/asegurar-espacio.ts) o al correr el seed.</p>
        <Link className="btn" href="/espacios">Ver espacios</Link>
      </section>
    );
  }
  const tz = espacio.zonaHoraria;
  const ahora = new Date();
  const proximoLargo = proximoHorarioPublicacion("EPISODIO_LARGO", ahora);
  const proximoShort = proximoHorarioPublicacion("SHORT_YT", ahora);
  const proximoDoc = proximoHorarioDocumental(ahora);
  const todas = await piezasConEventos(espacio.id);
  const pendientes = todas.filter(esPiezaYouTube);
  const listas = pendientes.filter((p) => estadoAutomatizacion(p).listoParaPublicar);

  return (
    <section>
      <h1>Automatizar YouTube</h1>
      <p className="lead">
        {CANAL_NOMBRE} · {CANAL_HANDLE} · {espacio.promesa}
      </p>

      <div className="kpis">
        <div className="kpi">
          <span className="mono-lbl">Próximo largo</span>
          <b>{fmt(proximoLargo, tz)}</b>
          <span>Domingo 15:00 Ecuador</span>
        </div>
        <div className="kpi">
          <span className="mono-lbl">Próximo Short</span>
          <b>{fmt(proximoShort, tz)}</b>
          <span>Lunes, miércoles o viernes 17:00 Ecuador</span>
        </div>
        <div className="kpi">
          <span className="mono-lbl">Próximo documental</span>
          <b>{fmt(proximoDoc, tz)}</b>
          <span>Jueves 16:00 Ecuador (a partir de la semana 5)</span>
        </div>
        <div className="kpi">
          <span className="mono-lbl">Listas para publicar</span>
          <b>{listas.length} de {pendientes.length}</b>
          <span>Piezas con producción completa, a falta de Studio</span>
        </div>
      </div>

      <section className="panel" aria-labelledby="pendientes-yt">
        <div className="flujo-cab">
          <h2 id="pendientes-yt">Piezas pendientes del canal</h2>
          <Link className="btn" href="/nueva">Nueva pieza</Link>
        </div>
        {pendientes.length ? (
          <ul className="agenda">
            {pendientes.map((p) => {
              const cur = actual(p)!;
              const estado = estadoAutomatizacion(p);
              const checklist = checklistPublicacionYouTube({
                titulo: p.titulo,
                tipo: p.tipo,
                duracionSeg: p.duracionSeg,
                publicada: estado.listoParaRegistrar,
              });
              return (
                <li key={p.id}>
                  <span className="mono">{fdia(p.fechaPublicacion).toUpperCase()}</span>
                  <span>
                    <Link href={`/pieza/${p.id}`}>{p.titulo}</Link>
                    <span className="ev-meta"> · {TIPO_N[p.tipo]} · {resumenAutomatizacion(p)}</span>
                    <br />
                    <span className="ev-meta">
                      Etapa actual: {cur.et.n} · Falta: {estado.faltan.length ? estado.faltan.join(", ") : "nada"}
                      {checklist.pendientes.length ? ` · Checklist YouTube: ${checklist.pendientes.join(", ")}` : " · Checklist YouTube completo"}
                    </span>
                    <span> <RedesChips p={p} /></span>
                  </span>
                  <Pill s={cur.s} texto={cur.et.n} />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="empty">No hay episodios largos ni Shorts pendientes en el espacio Crónicas del Tiempo.</p>
        )}
      </section>

      <p className="hint">
        La publicación es manual por YouTube Studio: sube el video final, programa la hora del calendario
        y registra el enlace en Bitácora (etapa «Publicación»). Muse produce guion, narración, video,
        montaje y video final; James aprueba cada entrega.
      </p>
    </section>
  );
}
