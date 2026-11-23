import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ESTADO_N, ETAPAS, ETAPA_FINAL, SIN_ENLACE, TIPO_N, esVideo, redN } from "@/lib/etapas";
import { actual, atrasado, estadoEtapa, estadoRed, fdia, fmt, porAprobar, pubInfo, quien, redesDe, registradoDespues } from "@/lib/estado";
import { FormRepublicar } from "@/components/FormRepublicar";
import { RedNombre } from "@/components/RedIcono";
import { socioActual } from "@/lib/sesion";
import { Entregable, Pill, RedesChips, Timeline, cls } from "@/components/ui";
import { FormAprobar } from "@/components/FormAprobar";
import { FormTextos } from "@/components/FormTextos";
import { GuionPrevia, esGuionJson } from "@/components/GuionPrevia";
import { textoPara } from "@/lib/publicar";
import { hashtagsDe } from "@/lib/espacios";
import { FormHorario } from "@/components/FormHorario";
import { cuandoTexto, diaLocal, esHorarioDelEspacio, horaLocal, horariosDe, siguienteHorario, zonaDe } from "@/lib/horarios";
import { tzNombre } from "@/lib/estado";
import { FormTikTok } from "@/components/FormTikTok";
import { EntregableLaminas, GaleriaLaminas } from "@/components/Laminas";
import { esDeLaminas, laminasDe } from "@/lib/laminas";
import { ttAuditada, ttConectado } from "@/lib/publicar/tiktok";
import { AVISO_SIN_AUDITORIA, leerFicha, privacidadN } from "@/lib/publicar/tiktok-logica";
import { estaTomado, queFalta } from "@/lib/render-cola";

export const dynamic = "force-dynamic";

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const u = await socioActual();
  const { id } = await params;
  const p = await db.pieza.findUnique({ where: { id: Number(id) }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, cambios: { include: { usuario: true }, orderBy: { createdAt: "desc" } }, espacio: true } });
  if (!p) notFound();
  const [users, filas] = await Promise.all([db.user.findMany(), db.publicacionRed.findMany({ where: { piezaId: p.id } })]);
  // TikTok: cuenta conectada del espacio y datos confirmados en la ficha
  const conTikTok = redesDe(p).includes("TIKTOK") && (esVideo(p.tipo) || esDeLaminas(p.tipo));
  const tt = conTikTok ? await ttConectado(p.espacioId) : null;
  const fichaTt = leerFicha(p.tiktok);
  const cur = actual(p), late = atrasado(p), I = pubInfo(p), rev = porAprobar([p])[0];
  const medida = esVideo(p.tipo) ? `${p.duracionSeg} s` : p.tipo === "CARRUSEL" ? `${p.laminas} láminas` : "1 imagen";
  const etapas = ETAPAS[p.tipo];
  const hechas = etapas.filter((et) => estadoEtapa(p, et.k).s === "LISTO").length;
  // Hora de publicación (Video 3D, imagen y carrusel, que es lo que sale solo). Se puede cambiar mientras no haya empezado a publicarse.
  const tzEsp = zonaDe(p.espacio);
  const etapaFinal = ETAPA_FINAL[p.tipo];
  const conHora = !!etapaFinal;
  const lams = esDeLaminas(p.tipo) ? laminasDe(p) : [];
  const empezo = filas.length > 0 || Object.keys(I).length > 0;
  const aprobado = !!etapaFinal && estadoEtapa(p, etapaFinal).s === "LISTO";
  // Producción automática del Video 3D: voz al aprobar el guion y render en la laptop.
  const falta = queFalta(p, p.escenaEn);
  const rj = (p.render && typeof p.render === "object" && !Array.isArray(p.render) ? p.render : {}) as Record<string, string | null | undefined>;
  const produccion = p.tipo !== "VIDEO_3D" ? null
    : falta === "voz" ? (rj.vozError ? <span className="err">Voz pendiente: {rj.vozError}</span> : "Generando la voz de ElevenLabs (o en cola)")
    : falta === "render" ? (estaTomado(p.renderTomado) ? `Renderizando en ${rj.equipo ?? "la laptop"} desde ${fmt(p.renderTomado!, u.zonaHoraria)}`
      : rj.error ? <span className="err">El último render falló: {rj.error}</span> : "En cola del trabajador de render")
    : null;

  return (
    <section className="ficha">
      {/* Cabecera: chips, título, fecha y accesos */}
      <header className="panel ficha-cab">
        <div className="ficha-cab-txt">
          <div className="detalle-chips">
            {cur ? <Pill s={cur.s} texto={`${cur.et.n} · ${ESTADO_N[cur.s]}`} /> : <Pill s="LISTO" texto="Publicada" />}
            <span className="tag">{TIPO_N[p.tipo]}</span>
            <span className="tag">{p.formato}</span>
            {p.serie && <span className="tag">{p.serie} · parte {p.parte}</span>}
            {late && <span className="tag tag-late">Atrasada</span>}
          </div>
          <h1>{p.titulo}</h1>
          <div className="detalle-meta">
            <span>Publica <b className={`mono${late ? " late" : ""}`}>{fdia(p.fechaPublicacion)} {p.fechaPublicacion.getUTCFullYear()}</b></span>
            {conHora && p.publicarEn && !empezo && <span>Se publica: <b className="mono">{cuandoTexto(p.publicarEn, tzEsp)}</b></span>}
            <span>Responsable <b>{quien(p, users)}</b></span>
            <RedesChips p={p} />
          </div>
        </div>
        <div className="ficha-acciones">
          <Link className="btn ghost" href={`/pieza/${p.id}/editar`}>Editar pieza</Link>
          <Link className="btn" href={`/registrar?pieza=${p.id}`}>Registrar avance</Link>
        </div>
      </header>

      {/* Etapas como tarjetas */}
      <ol className="etapas-fila" aria-label={`Etapas: ${hechas} de ${etapas.length} listas`}>
        {etapas.map((et, n) => {
          const { s, last } = estadoEtapa(p, et.k);
          const es = cur?.et.k === et.k;
          return (
            <li key={et.k} className={`etapa-card ${cls(s)}${es ? " actual" : ""}`} aria-current={es ? "step" : undefined}>
              <span className="etapa-n mono">{String(n + 1).padStart(2, "0")}</span>
              <b>{et.n}</b>
              <span className="etapa-s"><span className="dot" />{ESTADO_N[s]}</span>
              <span className="etapa-q">{last ? `${last.usuario.name?.split(" ")[0] ?? ""} · ${fmt(last.createdAt, u.zonaHoraria)}` : "Sin movimientos"}</span>
            </li>
          );
        })}
      </ol>

      <div className="grid2">
        <div className="panel" style={{ minWidth: 0 }}>
          <div className="panel-tit"><h2>Bitácora</h2><span className="hint">{p.eventos.length} movimientos</span></div>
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

        <div className="ficha-lado">
          {rev && (
            <div className="panel revision">
              <div className="panel-tit"><h2>{rev.et.n} por aprobar</h2><Link className="ev-link" href={`/aprobar?id=${p.id}`}>Ver en la bandeja</Link></div>
              <p className="ev-meta" style={{ marginTop: 0 }}>Enviado por {rev.envio.usuario.name}, {fmt(rev.envio.createdAt, u.zonaHoraria)}.</p>
              {rev.envio.nota && <blockquote className="detalle-nota">{rev.envio.nota}</blockquote>}
              {esDeLaminas(p.tipo) && <div style={{ margin: "0 0 12px" }}><EntregableLaminas etapa={rev.et.k} nota={rev.envio.nota} tipo={p.tipo} /></div>}
              {rev.enlace && !(esDeLaminas(p.tipo) && rev.et.k === "arte") && <div style={{ margin: "0 0 12px" }}>{esGuionJson(rev.enlace) ? <GuionPrevia url={rev.enlace} /> : <Entregable url={rev.enlace} />}</div>}
              {rev.envio.usuarioId === u.id
                ? <p className="hint">Lo mandaste tú a revisión: lo aprueba otro socio.</p>
                : <FormAprobar piezaId={p.id} etapa={rev.et.k} etapaN={rev.et.n} pideEnlace={!rev.enlace && !SIN_ENLACE.includes(rev.et.k)} />}
            </div>
          )}

          {conHora && cur && (
            <div className="panel" id="hora">
              <h2>Hora de publicación</h2>
              <p className="horario-cuando">{p.publicarEn
                ? <>Se publica: <b className="mono">{cuandoTexto(p.publicarEn, tzEsp)}</b>
                    {!esHorarioDelEspacio(p.espacio, horaLocal(p.publicarEn, tzEsp)) && (
                      <span className="horario-aviso">Esa hora no es de los horarios del espacio y a esa hora no corre la publicación automática: si no la publicas a mano, sale sola el <b className="mono">{cuandoTexto(siguienteHorario(p.espacio, p.publicarEn), tzEsp)}</b>.</span>
                    )}</>
                : aprobado ? "Sin hora: recibe el siguiente hueco libre en el próximo ciclo de publicación." : `Sin hora: al aprobar el ${esDeLaminas(p.tipo) ? "arte final" : "video final"} recibe el siguiente hueco libre.`}</p>
              {empezo
                ? <p className="hint">La pieza ya empezó a publicarse: la hora no se puede cambiar.</p>
                : <FormHorario key={p.publicarEn?.toISOString() ?? "sin-hora"} piezaId={p.id} horarios={horariosDe(p.espacio)} tieneHora={!!p.publicarEn} zona={tzNombre(tzEsp)}
                    hoy={diaLocal(new Date(), tzEsp)} ahora={horaLocal(new Date(), tzEsp)}
                    dia={p.publicarEn ? diaLocal(p.publicarEn, tzEsp) : p.fechaPublicacion.toISOString().slice(0, 10)}
                    hora={p.publicarEn ? horaLocal(p.publicarEn, tzEsp) : ""} />}
            </div>
          )}

          <div className="panel">
            <h2>Publicación por red</h2>
            {redesDe(p).map((k) => {
              const i = I[k]; const reg = i && !i.correcciones.length ? registradoDespues(i.orig, u.zonaHoraria) : null;
              const fila = filas.find((f) => f.red === k) ?? null;
              const st = estadoRed(p, k, fila);
              const pill = i ? (st.puede ? <Pill s="EN_REVISION" texto="Enlace dudoso" /> : <Pill s="LISTO" texto="Publicado" />)
                : fila?.estado === "ERROR" ? <Pill s="RECHAZADO" texto="Error" />
                : fila?.estado === "PROCESANDO" ? <Pill s="EN_CURSO" texto="Publicando" />
                : fila?.estado === "MANUAL" ? <Pill s="EN_REVISION" texto="Subir a mano" />
                : k === "TIKTOK" && tt && !fichaTt ? <Pill s="EN_REVISION" texto="TikTok: falta confirmar" /> : <Pill s="PENDIENTE" />;
              const sinPub = k === "TIKTOK" && tt && !fila
                ? (fichaTt ? `Confirmado · ${privacidadN(fichaTt.privacidad)}${ttAuditada() ? "" : ` (${AVISO_SIN_AUDITORIA})`}` : <a className="ev-link" href="#tiktok">Confirma los datos de TikTok para que se publique</a>)
                : "Sin publicar";
              return (
                <div className="redrow" key={k}><b><RedNombre red={k} /></b>{pill}
                  <span className="ev-meta">{i ? <>{fmt(i.cuando, u.zonaHoraria)}{reg ? ` (registrado ${reg})` : ""} · {i.orig.usuario.name} · <a className="ev-link" href={i.enlace || "#"} target="_blank" rel="noopener noreferrer">ver publicación</a>
                    {i.correcciones.length > 0 && <> · corregido por {i.ultimo.usuario.name}, {fmt(i.ultimo.createdAt, u.zonaHoraria)}</>}
                    {" · "}<Link className="ev-link" href={`/pieza/${p.id}/corregir?red=${k}`}>corregir</Link></> : fila?.estado === "ERROR" ? <span className="err">{fila.error}</span> : sinPub}</span>
                  <FormRepublicar piezaId={p.id} red={k} redNombre={redN(k)} puede={st.puede} motivo={st.motivo} />
                </div>);
            })}
          </div>

          <div className="panel">
            <h2>Datos de la pieza</h2>
            <dl className="kv">
              <dt>Espacio</dt><dd><Link className="ev-link" href={`/espacios/${p.espacio.id}`}>{p.espacio.nombre}</Link></dd>
              <dt>Tipo</dt><dd>{TIPO_N[p.tipo]}</dd>
              <dt>Formato</dt><dd>{p.formato} · {medida}</dd>
              {p.serie && <><dt>Serie</dt><dd>{p.serie} · parte {p.parte}</dd></>}
              <dt>Etapa actual</dt><dd>{cur ? `${cur.et.n} · ${ESTADO_N[cur.s]}` : "Publicada"}</dd>
              <dt>Responsable</dt><dd>{quien(p, users)}</dd>
              {p.tipo === "VIDEO_3D" && <><dt>Escena 3D</dt><dd>{p.escena ? <a className="ev-link" href={p.escena} target="_blank" rel="noopener noreferrer">A medida</a> : "Plantilla genérica (si Claude no sube una a medida)"}</dd></>}
              {produccion && <><dt>Producción</dt><dd>{produccion}</dd></>}
              <dt>Carpeta</dt><dd>{p.carpetaDrive ? <a className="ev-link" href={p.carpetaDrive} target="_blank" rel="noopener noreferrer">Abrir en Drive</a> : "Sin carpeta aún"}</dd>
            </dl>
          </div>

          {lams.length > 0 && rev?.et.k !== "arte" && (
            <div className="panel">
              <div className="panel-tit"><h2>Arte final</h2><span className="hint">{lams.length} lámina{lams.length > 1 ? "s" : ""}{aprobado ? " · aprobado" : ""}</span></div>
              <GaleriaLaminas urls={lams} />
            </div>
          )}

          {(esVideo(p.tipo) || esDeLaminas(p.tipo)) && (() => {
            // El kit manual queda de respaldo: sin cuenta conectada, si ya se avisó para subirlo a mano o si la publicación dio error.
            const filaTt = filas.find((f) => f.red === "TIKTOK");
            const kit = redesDe(p).includes("TIKTOK") && !I.TIKTOK && (esVideo(p.tipo) ? estadoEtapa(p, "video").s === "LISTO" : aprobado) && (!tt || filaTt?.estado === "MANUAL" || filaTt?.estado === "ERROR");
            const final = esVideo(p.tipo) ? [...p.eventos].reverse().find((e) => e.etapa === "video" && e.enlace)?.enlace : lams[0];
            const t = (red: Parameters<typeof textoPara>[1]) => textoPara(p, red, hashtagsDe(p.espacio));
            return (
              <>
                {conTikTok && tt && !I.TIKTOK && filaTt?.estado !== "MANUAL" && (
                  <FormTikTok piezaId={p.id} duracionSeg={esVideo(p.tipo) ? p.duracionSeg : null} fotos={!esVideo(p.tipo)} guardada={fichaTt} abierta={!fichaTt}
                    confirmada={fichaTt ? `Confirmado por ${fichaTt.aceptado.socio}, ${fmt(new Date(fichaTt.aceptado.fecha), u.zonaHoraria)}.` : null} />
                )}
                {kit && final && (
                  <div className="panel">
                    <h2>Kit para subir a TikTok</h2>
                    <p className="ev-meta" style={{ marginTop: 0 }}>1. {lams.length ? "Abre las láminas y guárdalas" : "Abre el video y guárdalo"} en el celular. 2. Súbelo en TikTok con este texto. 3. Registra el enlace en «Registrar avance» → Publicación → TikTok.</p>
                    {lams.length
                      ? <p className="kit-laminas">{lams.map((u, i) => <a key={u} className="ev-link" href={u} target="_blank" rel="noopener noreferrer">Lámina {i + 1}</a>)}</p>
                      : <p><a className="ev-link" href={final} target="_blank" rel="noopener noreferrer">Abrir video final (MP4)</a></p>}
                    <label className="lbl" htmlFor="kit-tt">Texto para TikTok</label>
                    <textarea id="kit-tt" readOnly rows={4} defaultValue={t("TIKTOK").descripcion} style={{ width: "100%" }} />
                  </div>
                )}
                <details className="panel textos">
                  <summary>Textos para publicar</summary>
                  <div style={{ marginTop: 12 }}>
                    <FormTextos piezaId={p.id} redes={redesDe(p)} t={{
                      INSTAGRAM: t("INSTAGRAM").descripcion, FACEBOOK: t("FACEBOOK").descripcion, TIKTOK: t("TIKTOK").descripcion,
                      YT_TITULO: t("YOUTUBE").titulo, YT_DESC: t("YOUTUBE").descripcion.replace(/\n\n#Shorts$/, ""),
                    }} />
                  </div>
                </details>
              </>
            );
          })()}
        </div>
      </div>
    </section>
  );
}
