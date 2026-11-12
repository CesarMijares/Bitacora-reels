"use client";
import { useState } from "react";
import { BLOQUE_N, type Analisis } from "@/lib/viral";

const COLOR: Record<string, string> = {
  gancho: "#FF6B6B", promesa: "#F2B53A", contexto: "#4DA3FF", desarrollo: "#5B6CFF", regancho: "#8A7BFF", giro: "#B46CFF", cierre: "#3DD68C", cta: "#2FBFA5",
};
const PESTANAS = ["Estructura", "Gancho", "Guion", "Edición", "Estilo", "Nicho"] as const;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Dato({ v, n }: { v: React.ReactNode; n: string }) {
  return <div className="vir-dato"><b>{v}</b><small>{n}</small></div>;
}

/** Análisis de un viral por pestañas: estructura en el tiempo, gancho, guion, edición, estilo y nicho. */
export function AnalisisViral({ a, duracion, espacios }: { a: Analisis; duracion: number | null; espacios: Record<number, string> }) {
  const [tab, setTab] = useState<(typeof PESTANAS)[number]>("Estructura");
  const total = duracion || Math.max(...a.estructura.bloques.map((b) => b.fin), 1);
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((x) => x * total);
  const e = a.edicion;
  return (
    <div className="panel vir-analisis">
      <div className="tabs-vir" role="tablist" aria-label="Análisis">
        {PESTANAS.map((p) => <button key={p} type="button" role="tab" aria-selected={tab === p} onClick={() => setTab(p)}>{p}</button>)}
      </div>

      {tab === "Estructura" && (
        <div className="vir-tab" role="tabpanel">
          <h3>Estructura en el tiempo</h3>
          <div className="vir-linea" aria-hidden="true">
            {a.estructura.bloques.map((b, i) => (
              <span key={i} title={`${BLOQUE_N[b.tipo]} ${mmss(b.ini)}–${mmss(b.fin)}`} style={{ flexGrow: Math.max(b.fin - b.ini, 0.5), background: COLOR[b.tipo] }}>
                {b.fin - b.ini >= total * 0.08 ? BLOQUE_N[b.tipo] : ""}
              </span>
            ))}
          </div>
          <div className="vir-marcas mono" aria-hidden="true">{marcas.map((m, i) => <span key={i}>{mmss(m)}</span>)}</div>
          <ol className="vir-bloques">
            {a.estructura.bloques.map((b, i) => (
              <li key={i}><span className="vir-chip" style={{ background: COLOR[b.tipo] }} />
                <b>{BLOQUE_N[b.tipo]}</b><span className="mono">{mmss(b.ini)}–{mmss(b.fin)}</span>{b.texto && <span className="hint">{b.texto}</span>}</li>
            ))}
          </ol>
          {(a.estructura.bucle || a.estructura.notas) && <p className="hint">{a.estructura.bucle ? "Termina en bucle: la última frase empalma con la primera. " : ""}{a.estructura.notas}</p>}
        </div>
      )}

      {tab === "Gancho" && (
        <div className="vir-tab" role="tabpanel">
          <h3>Gancho{a.gancho.segundos != null ? ` (0:00–${mmss(a.gancho.segundos)})` : ""}</h3>
          <blockquote className="vir-cita">«{a.gancho.texto}»</blockquote>
          <div className="vir-datos">
            <Dato v={a.gancho.tipo} n="Tipo de gancho" />
            <Dato v={a.gancho.visual} n="Lo que se ve" />
            {a.gancho.sinSonido != null && <Dato v={a.gancho.sinSonido ? "Sí" : "No"} n="Funciona sin sonido" />}
          </div>
        </div>
      )}

      {tab === "Guion" && (
        <div className="vir-tab" role="tabpanel">
          <h3>Guion por función</h3>
          <dl className="vir-guion">
            {a.guion.frases.map((f, i) => <div key={i}><dt className="mono">{f.funcion}</dt><dd>{f.texto}</dd></div>)}
          </dl>
          <p className="hint">{[a.guion.palabrasPorSegundo && `${a.guion.palabrasPorSegundo.toLocaleString("es")} palabras por segundo`, a.guion.tono && `tono: ${a.guion.tono}`].filter(Boolean).join(" · ")}</p>
        </div>
      )}

      {tab === "Edición" && (
        <div className="vir-tab" role="tabpanel">
          <h3>Edición</h3>
          <div className="vir-datos">
            {e.planoMedioSeg != null && <Dato v={`${e.planoMedioSeg.toLocaleString("es")} s`} n="Duración media de un plano" />}
            {e.cortesPorMinuto != null && <Dato v={e.cortesPorMinuto} n="Cortes por minuto" />}
            {e.cortes != null && <Dato v={e.cortes} n="Cortes en total" />}
            {e.zooms != null && <Dato v={e.zooms} n="Zooms de impacto" />}
            {e.subtitulos && <Dato v={e.subtitulos} n="Subtítulos" />}
            {e.textoPantalla && <Dato v={e.textoPantalla} n="Texto en pantalla" />}
            {e.efectos && <Dato v={e.efectos} n="Efectos de sonido" />}
            {e.musica && <Dato v={e.musica} n="Música" />}
          </div>
          {e.aprovechable && <p className="vir-motor"><b>Qué toma el motor:</b> {e.aprovechable}</p>}
        </div>
      )}

      {tab === "Estilo" && (
        <div className="vir-tab" role="tabpanel">
          <h3>Estilo visual</h3>
          {!!a.estilo.paleta?.length && <div className="vir-paleta">{a.estilo.paleta.map((c) => <span key={c} style={{ background: c }} title={c}><small className="mono">{c}</small></span>)}</div>}
          <div className="vir-datos">
            {a.estilo.camara && <Dato v={a.estilo.camara} n="Cámara" />}
            {a.estilo.iluminacion && <Dato v={a.estilo.iluminacion} n="Iluminación" />}
            {a.estilo.tipografia && <Dato v={a.estilo.tipografia} n="Tipografía" />}
            {a.estilo.estiloMotor && <Dato v={a.estilo.estiloMotor} n="Estilo del motor más parecido" />}
          </div>
        </div>
      )}

      {tab === "Nicho" && (
        <div className="vir-tab" role="tabpanel">
          <h3>Nicho y público</h3>
          <div className="vir-datos">
            <Dato v={a.nicho.nicho} n="Nicho" />
            {a.nicho.formato && <Dato v={a.nicho.formato} n="Formato" />}
            {a.nicho.emocion && <Dato v={a.nicho.emocion} n="Emoción principal" />}
            {a.nicho.accion && <Dato v={a.nicho.accion} n="Acción que provoca" />}
            {a.nicho.publico && <Dato v={a.nicho.publico} n="Público" />}
          </div>
          <ul className="vir-encaje">
            {a.adaptaciones.map((x) => (
              <li key={x.espacioId}><span>Encaja con {espacios[x.espacioId] ?? `espacio ${x.espacioId}`}</span><b className={`enc-${x.encaje}`}>{{ alto: "Alto", medio: "Medio", bajo: "Solo la estructura" }[x.encaje]}</b></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
