import Link from "next/link";
import { db } from "@/lib/db";
import { TIPO_N } from "@/lib/etapas";
import { actual, atrasado, fdia, miembros, nombreGrupo, tomadoPor } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { Pill, RedesChips } from "@/components/ui";
import { Carrusel } from "@/components/Carrusel";

export const dynamic = "force-dynamic";

export default async function Pendientes() {
  const u = await socioActual();
  const [ps, users] = await Promise.all([piezasConEventos((await espacioActivo()).id), db.user.findMany()]);
  const items = ps.flatMap((p) => {
    const cur = actual(p);
    if (!cur) return [];
    if (cur.s === "EN_REVISION") return [{ p, cur, txt: "Aprobar" }];
    if (!miembros(cur.et.grupo, users).some((m) => m.id === u.id)) return [];
    const t = tomadoPor(p, cur.et, users);
    if (t && t.id !== u.id) return [];
    return [{ p, cur, txt: t ? "Lo tienes tú" : `Disponible para ${nombreGrupo(cur.et.grupo, users)}` }];
  });
  return (
    <section>
      <h1>Pendientes de {u.name}</h1>
      <p className="lead">Área: {u.area}. Ves también los guiones por aprobar y lo que pueda tomar cualquiera de tu grupo.</p>
      {items.length ? (
        <Carrusel etiqueta={`Pendientes de ${u.name}`}>
          {items.map(({ p, cur, txt }) => (
            <div className="card" key={p.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                <span className={`mono ${atrasado(p) ? "late" : ""}`}>Publica {fdia(p.fechaPublicacion)}{atrasado(p) ? " · atrasada" : ""}</span><Pill s={cur.s} />
              </div>
              <h3>{p.titulo}</h3>
              <div className="ev-meta">{txt}: <b>{cur.et.n}</b> · {TIPO_N[p.tipo]}</div>
              <div><RedesChips p={p} /></div>
              <Link className="btn ghost card-accion" href={cur.s === "EN_REVISION" ? `/pieza/${p.id}` : `/registrar?pieza=${p.id}`} style={{ textAlign: "center", textDecoration: "none" }}>{cur.s === "EN_REVISION" ? "Aprobar o rechazar" : "Registrar avance"}</Link>
            </div>
          ))}
        </Carrusel>
      ) : <p className="empty">No tienes nada pendiente.</p>}
    </section>
  );
}
