import type { Red } from "@prisma/client";
import { socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { tzNombre } from "@/lib/estado";
import { diaTexto, zonaDe } from "@/lib/horarios";
import { MIN_MEDIDAS, SEMANAS_AVISO, UMBRAL } from "@/lib/rendimiento";
import { rendimientoDe } from "@/lib/rendimiento-datos";
import { RedNombre } from "@/components/RedIcono";
import { FormCerrarPrueba, FormProbarHorario } from "@/components/FormPruebaHorario";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rendimiento · Bitácora" };

const REDES: Red[] = ["INSTAGRAM", "FACEBOOK", "YOUTUBE", "TIKTOK"];
const miles = (n: number) => Math.round(n).toLocaleString("es-EC");
const pct = (i: number) => `${i >= 1 ? "+" : "−"}${Math.abs(Math.round((i - 1) * 100))} %`;

export default async function Rendimiento() {
  await socioActual();
  const esp = await espacioActivo();
  const ahora = new Date(), tz = zonaDe(esp);
  const { tabla, aviso, prueba, resultado, medidas, horarios } = await rendimientoDe(esp, ahora);
  const redes = REDES.filter((r) => tabla.some((f) => f.porRed[r]));
  const comparables = tabla.filter((f) => f.comparable && horarios.includes(f.horario)).length;

  return (
    <section className="rend">
      <header className="esp-cab">
        <div>
          <h1>Rendimiento · {esp.nombre}</h1>
          <p className="lead">Qué horario rinde más, medido con las vistas de cada publicación a las 24 horas. Horarios en {tzNombre(tz)}.</p>
        </div>
      </header>

      {aviso && (
        <div className="panel rend-aviso" role="status">
          <h2>{aviso.texto}</h2>
          <p className="ev-meta">Lleva {SEMANAS_AVISO} semanas seguidas por debajo del {UMBRAL * 100} % de la mediana de los otros horarios.
            {aviso.propuesto ? ` Si lo confirmas, ${aviso.propuesto} reemplaza a ${aviso.horario} durante 2 semanas y después se comparan los dos. La app no cambia los horarios sola.` : " No hay un horario cercano libre para proponer: cámbialo a mano en Espacios → Configurar."}</p>
          {aviso.propuesto && <FormProbarHorario espacioId={esp.id} flojo={aviso.horario} propuesto={aviso.propuesto} />}
        </div>
      )}

      {prueba && resultado && (
        <div className="panel rend-aviso" role="status">
          <h2>{resultado.estado === "LISTA" ? `Terminó la prueba de ${prueba.propuesto}` : `Probando ${prueba.propuesto} en lugar de ${prueba.flojo}`}</h2>
          <p className="ev-meta">Del {diaTexto(new Date(prueba.inicio), tz)} al {diaTexto(new Date(prueba.fin), tz)} · la confirmó {prueba.socio}.
            {resultado.estado === "EN_CURSO" ? ` Faltan ${resultado.diasRestantes} día${resultado.diasRestantes === 1 ? "" : "s"}${resultado.diasRestantes ? "" : " (esperando las últimas mediciones)"}.` : ""}</p>
          <dl className="esp-num rend-comp">
            <div><dt>{prueba.flojo} · 3 semanas antes</dt><dd>{resultado.flojo.indice == null ? "—" : pct(resultado.flojo.indice)}</dd><small>{resultado.flojo.n} publicaciones</small></div>
            <div><dt>{prueba.propuesto} · durante la prueba</dt><dd>{resultado.propuesto.indice == null ? "—" : pct(resultado.propuesto.indice)}</dd><small>{resultado.propuesto.n} publicaciones</small></div>
            <div><dt>Diferencia</dt><dd>{resultado.diferencia == null ? "—" : `${resultado.diferencia >= 0 ? "+" : "−"}${Math.abs(resultado.diferencia)} %`}</dd><small>{resultado.diferencia == null ? "faltan mediciones" : resultado.diferencia >= 0 ? `${prueba.propuesto} rinde más` : `${prueba.flojo} rendía más`}</small></div>
          </dl>
          <p className="hint">Cada cifra es el rendimiento frente a una publicación típica del espacio (mediana).</p>
          <FormCerrarPrueba espacioId={esp.id} flojo={prueba.flojo} propuesto={prueba.propuesto} lista={resultado.estado === "LISTA"} />
        </div>
      )}

      <div className="panel" style={{ minWidth: 0 }}>
        <div className="panel-tit"><h2>Por horario</h2><span className="hint">mediana de vistas a 24 h</span></div>
        <div className="tabla-scroll">
          <table>
            <thead><tr><th>Horario</th>{redes.map((r) => <th key={r}><RedNombre red={r} size={13} /></th>)}<th>Publicaciones medidas</th><th>Frente a lo típico</th><th>Tendencia</th></tr></thead>
            <tbody>
              {tabla.map((f) => (
                <tr key={f.horario} className={horarios.includes(f.horario) ? undefined : "rend-viejo"}>
                  <td className="mono"><b>{f.horario}</b>{!horarios.includes(f.horario) && <small> · ya no se usa</small>}{prueba?.propuesto === f.horario && <small> · en prueba</small>}</td>
                  {redes.map((r) => <td key={r} className="mono">{f.porRed[r] ? <>{miles(f.porRed[r].mediana)} <small>({f.porRed[r].n})</small></> : "—"}</td>)}
                  <td className="mono">{f.publicaciones}{!f.comparable && <small> · faltan {MIN_MEDIDAS - f.publicaciones} para comparar</small>}</td>
                  <td className="mono">{f.comparable && f.indice != null ? pct(f.indice) : "—"}</td>
                  <td className="mono">{f.tendencia == null ? "—" : f.tendencia > 10 ? `↑ +${f.tendencia} %` : f.tendencia < -10 ? `↓ −${Math.abs(f.tendencia)} %` : "→ estable"}</td>
                </tr>
              ))}
              {!tabla.length && <tr><td colSpan={4 + redes.length} className="empty">Sin horarios.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="hint" style={{ marginTop: 10 }}>
          {medidas.length
            ? `Entre paréntesis, cuántas mediciones hay. Solo se comparan los horarios con al menos ${MIN_MEDIDAS} publicaciones medidas${comparables < 2 ? " (todavía no hay dos)" : ""}. «Frente a lo típico» compara cada publicación con la mediana de su red, para que un video viral o una red más grande no distorsionen. La tendencia compara las últimas ${SEMANAS_AVISO} semanas con las anteriores.`
            : "Todavía no hay mediciones. La Bitácora mide cada publicación a las 24 h y a las 72 h de salir, en las llamadas de publicación de cada horario."}
          {" "}TikTok se mide cuando la app esté aprobada.
        </p>
      </div>
    </section>
  );
}
