import { db } from "@/lib/db";
import { ETAPAS, TIPO_N } from "@/lib/etapas";
import { nombreGrupo } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { pausadasDe } from "@/lib/espacios-datos";
import { FormNueva } from "@/components/FormNueva";
import type { TipoPieza } from "@prisma/client";

export default async function Nueva() {
  await socioActual();
  const [users, esp] = await Promise.all([db.user.findMany(), espacioActivo()]);
  const tipos = Object.keys(TIPO_N) as TipoPieza[];
  const etapasTxt = Object.fromEntries(tipos.map((t) =>
    [t, ETAPAS[t].map((e) => `${e.n} (${nombreGrupo(e.grupo, users)})`).join(" → ")])) as Record<TipoPieza, string>;
  return (
    <section className="nueva">
      <h1>Nueva pieza</h1>
      <p className="lead">Agrega al calendario un video, una imagen o un carrusel. Las etapas se arman solas según el tipo. Se agrega al espacio <b>{esp.nombre}</b>.</p>
      <div className="nueva-grid">
        <FormNueva etapasTxt={etapasTxt} pausadas={Object.keys(pausadasDe(esp))} />
        <aside className="panel nueva-lado">
          <span className="mono-lbl">Cómo avanza cada tipo</span>
          {tipos.map((t) => (
            <div key={t} className="nueva-tipo">
              <b>{TIPO_N[t]}</b>
              <ol className="nueva-flujo">
                {ETAPAS[t].map((e, i) => (
                  <li key={e.k}><span className="mono">{String(i + 1).padStart(2, "0")}</span>{e.n}<small>{nombreGrupo(e.grupo, users)}{e.aprueba ? " · se aprueba" : ""}</small></li>
                ))}
              </ol>
            </div>
          ))}
          <p className="hint">Claude toma sola las etapas de idea, guion, voz y video a la 1:23; a los socios solo les llega lo que hay que aprobar.</p>
        </aside>
      </div>
    </section>
  );
}
