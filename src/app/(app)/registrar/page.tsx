import { db } from "@/lib/db";
import { ESTADO_N, ETAPAS, TIPO_N, redN } from "@/lib/etapas";
import { actual, cuandoPub, esCorreccion, estadoEtapa, fdia, fmt, nombreGrupo, pubInfo, publicadas, redesDe, tzNombre, utcALocal } from "@/lib/estado";
import { piezasConEventos, socioActual } from "@/lib/sesion";
import { espacioActivo } from "@/lib/espacios";
import { FormRegistrar, type PiezaForm } from "@/components/FormRegistrar";

export const dynamic = "force-dynamic";

export default async function Registrar({ searchParams }: { searchParams: Promise<{ pieza?: string }> }) {
  const u = await socioActual();
  const { pieza } = await searchParams;
  const [ps, users] = await Promise.all([piezasConEventos((await espacioActivo()).id), db.user.findMany()]);
  const data: PiezaForm[] = ps.map((p) => {
    const P = publicadas(p), cur = actual(p);
    return {
      id: p.id,
      label: `${fdia(p.fechaPublicacion)} · ${p.titulo} (${TIPO_N[p.tipo]})`,
      actual: cur?.et.k ?? "publica",
      etapas: ETAPAS[p.tipo].map((et) => {
        const { s, last } = estadoEtapa(p, et.k);
        return { k: et.k, n: et.n, s, sN: ESTADO_N[s], quien: nombreGrupo(et.grupo, users), last: last ? `${last.usuario.name}, ${fmt(last.createdAt, u.zonaHoraria)}` : "" };
      }),
      faltan: redesDe(p).filter((r) => !P[r]).map((r) => ({ k: r, n: redN(r) })),
      yaPublicada: Object.values(pubInfo(p)).map((i) => `${redN(i!.orig.red!)} (${i!.orig.usuario.name}, ${fmt(i!.cuando, u.zonaHoraria)})`).join(" · "),
      ultimos: [...p.eventos].reverse().slice(0, 6).map((ev) => ({
        id: ev.id, when: fmt(ev.createdAt, u.zonaHoraria), s: ev.estadoNuevo,
        head: ev.red ? (ev.estadoNuevo === "RECHAZADO" ? `Publicación en ${redN(ev.red)} anulada para volver a publicar` : ev.estadoNuevo !== "LISTO" ? `Listo para subir a ${redN(ev.red)}` : esCorreccion(p, ev) ? `Corrección en ${redN(ev.red)}` : `Publicado en ${redN(ev.red)} el ${fmt(cuandoPub(ev), u.zonaHoraria)}`) : `${ETAPAS[p.tipo].find((x) => x.k === ev.etapa)?.n}: ${ESTADO_N[ev.estadoAnterior]} → ${ESTADO_N[ev.estadoNuevo]}`,
        meta: `${ev.usuario.name}${ev.origen === "API" ? " · por API" : ""}`, nota: ev.nota ?? "", enlace: ev.enlace ?? "",
      })),
    };
  });
  return (
    <section>
      <h1>Registrar avance</h1>
      <p className="lead">Marca en qué va una etapa. La fecha, la hora y tu nombre los pone el sistema.</p>
      {data.length ? <FormRegistrar piezas={data} inicial={Number(pieza) || data[0].id} ahora={utcALocal(new Date(), u.zonaHoraria)} zona={tzNombre(u.zonaHoraria)} /> : <p className="empty">Todavía no hay piezas. Agrega la primera en «Nueva pieza».</p>}
    </section>
  );
}
