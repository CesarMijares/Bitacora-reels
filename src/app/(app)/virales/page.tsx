import Link from "next/link";
import { db } from "@/lib/db";
import { fmt } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { ESTADO_VIRAL } from "@/lib/viral";
import { FormViral } from "@/components/FormViral";

export const dynamic = "force-dynamic";

export default async function Virales() {
  const u = await socioActual();
  const [esp, espacios] = await Promise.all([espacioActivo(), db.espacio.findMany({ where: { activo: true }, orderBy: { id: "asc" } })]);
  const virales = await db.viral.findMany({ where: { espacioId: esp.id }, include: { creadoPor: true }, orderBy: { createdAt: "desc" }, take: 60 });

  return (
    <section className="vir">
      <header className="esp-cab">
        <div>
          <h1>Virales</h1>
          <p className="lead">Sube un video que esté funcionando y Claude lo desarma: estructura, gancho, guion, edición, estilo y nicho. Después lo conviertes en una pieza propia con un clic.</p>
        </div>
      </header>
      <div className="vir-inicio">
        <FormViral espacios={espacios.map((e) => ({ id: e.id, nombre: e.nombre }))} activo={esp.id} />
        <div className="panel">
          <div className="panel-tit"><h2>Analizados en {esp.nombre}</h2><span className="hint">{virales.length}</span></div>
          {virales.length ? (
            <ul className="vir-lista">
              {virales.map((v) => {
                const st = ESTADO_VIRAL[v.estado];
                return (
                  <li key={v.id}>
                    <Link href={`/virales/${v.id}`}>
                      <span className="vir-lista-tit"><b>{v.titulo}</b><small>{[v.origen, v.vistas && `${v.vistas} vistas`, v.creadoPor.name, fmt(v.createdAt, u.zonaHoraria)].filter(Boolean).join(" · ")}</small></span>
                      {v.piezaId && <span className="tag">Pieza #{v.piezaId}</span>}
                      <span className={`pill ${st.c}`}><span className="dot" />{st.n}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : <p className="empty">Todavía no hay virales en este espacio. Sube el primero con el formulario.</p>}
          <div className="vir-regla">
            <span className="mono-lbl">Qué se toma y qué no</span>
            <p><b>Se toma:</b> estructura, ritmo, tipo de gancho y recursos de edición. <b>No se toma:</b> clips, voz, música ni frases del original. El guion se escribe de nuevo con datos verificados.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
