import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { fmt } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { AnalisisSchema, ESTADO_VIRAL } from "@/lib/viral";
import { AnalisisViral } from "@/components/AnalisisViral";
import { FormConvertir } from "@/components/FormConvertir";
import { accionReintentarViral } from "../acciones";

export const dynamic = "force-dynamic";

export default async function Viral({ params }: { params: Promise<{ id: string }> }) {
  const u = await socioActual();
  const v = await db.viral.findUnique({ where: { id: Number((await params).id) }, include: { creadoPor: true, espacio: true, pieza: true } });
  if (!v) notFound();
  const espacios = Object.fromEntries((await db.espacio.findMany({ where: { activo: true } })).map((e) => [e.id, e.nombre])) as Record<number, string>;
  const st = ESTADO_VIRAL[v.estado];
  const a = v.estado === "LISTO" ? AnalisisSchema.safeParse(v.analisis) : null;

  return (
    <section className="vir">
      <nav className="esp-ruta" aria-label="Ruta"><Link href="/virales">Virales</Link><span aria-hidden="true">/</span><span>{v.titulo}</span></nav>
      <header className="esp-cab">
        <div>
          <h1>{v.titulo}</h1>
          <p className="lead">{[v.origen, v.vistas && `${v.vistas} vistas`, `subido por ${v.creadoPor.name} el ${fmt(v.createdAt, u.zonaHoraria)}`, `para ${v.espacio.nombre}`].filter(Boolean).join(" · ")}</p>
        </div>
        <span className={`pill ${st.c}`}><span className="dot" />{st.n}</span>
      </header>

      <div className="vir-detalle">
        <aside className="vir-lado">
          <div className="panel vir-video">
            <video src={v.videoUrl} controls preload="metadata" playsInline />
            {v.nota && <p className="hint">Nota: {v.nota}</p>}
          </div>
          {a?.success && (
            <div className="panel">
              <span className="mono-lbl">Por qué funcionó</span>
              <ol className="vir-porque">{a.data.porque.map((p, i) => <li key={i}>{p}</li>)}</ol>
              <p className="hint">{a.data.resumen}</p>
            </div>
          )}
        </aside>

        {v.estado !== "LISTO" ? (
          <div className="panel vir-espera">
            {v.estado === "ERROR" ? (
              <>
                <h2>No se pudo analizar</h2>
                <p className="err">{v.error}</p>
                <form action={accionReintentarViral}><input type="hidden" name="id" value={v.id} /><button className="btn" type="submit">Volver a la cola</button></form>
              </>
            ) : (
              <>
                <h2>{v.estado === "ANALIZANDO" ? "Claude lo está analizando" : "En cola para analizar"}</h2>
                <p className="hint">Claude revisa cada hora: corta las escenas, transcribe la voz, mira los fotogramas clave y escribe el análisis. Esta página se completa sola cuando termina; recárgala más tarde.</p>
                <ol className="vir-pasos">
                  <li>Detección de cortes de escena</li><li>Transcripción palabra por palabra</li><li>Fotogramas clave</li><li>Audio: música y ritmo</li><li>Análisis de Claude y adaptación a cada espacio</li>
                </ol>
              </>
            )}
          </div>
        ) : a?.success ? (
          <>
            <AnalisisViral a={a.data} duracion={v.duracionSeg} espacios={espacios} />
            <aside className="vir-lado">
              <div className="panel vir-convertir-panel">
                <span className="mono-lbl">Convertir en pieza propia</span>
                {v.pieza
                  ? <p>Ya es la pieza <Link className="ev-link" href={`/pieza/${v.pieza.id}`}>#{v.pieza.id} «{v.pieza.titulo}»</Link>.</p>
                  : <FormConvertir id={v.id} adaptaciones={a.data.adaptaciones} espacios={espacios} inicial={v.espacioId} />}
              </div>
              {(a.data.seToma?.length || a.data.noSeToma?.length) ? (
                <div className="panel">
                  <span className="mono-lbl">Qué se toma y qué no</span>
                  {a.data.seToma?.length ? <p><b className="vir-si">Se toma:</b> {a.data.seToma.join(", ")}.</p> : null}
                  {a.data.noSeToma?.length ? <p><b className="vir-no">No se toma:</b> {a.data.noSeToma.join(", ")}.</p> : null}
                </div>
              ) : null}
            </aside>
          </>
        ) : <div className="panel"><p className="err">El análisis guardado no tiene el formato esperado.</p></div>}
      </div>
    </section>
  );
}
