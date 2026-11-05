import Link from "next/link";
import { notFound } from "next/navigation";
import type { Red } from "@prisma/client";
import { db } from "@/lib/db";
import { redN } from "@/lib/etapas";
import { fmt, pubInfo, tzNombre, utcALocal } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import { FormCorregir, type PubForm } from "@/components/FormCorregir";

export const dynamic = "force-dynamic";

export default async function CorregirPublicacion({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ red?: string }> }) {
  const u = await socioActual();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const { red } = await searchParams;
  const p = await db.pieza.findUnique({ where: { id }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } } });
  if (!p) notFound();
  const pubs: PubForm[] = Object.values(pubInfo(p)).map((i) => ({
    red: i!.orig.red as Red, nombre: redN(i!.orig.red!), enlace: i!.enlace, cuando: utcALocal(i!.cuando, u.zonaHoraria),
    resumen: `Publicado el ${fmt(i!.cuando, u.zonaHoraria)} por ${i!.orig.usuario.name}${i!.correcciones.length ? ` · ${i!.correcciones.length} corrección${i!.correcciones.length === 1 ? "" : "es"}` : ""}`,
  }));
  return (
    <section>
      <h1>Corregir publicación</h1>
      <p className="lead">{p.titulo}. La corrección no borra el registro anterior: queda en la bitácora con tu nombre, la hora y el motivo.</p>
      {pubs.length
        ? <FormCorregir piezaId={p.id} pubs={pubs} inicial={pubs.some((x) => x.red === red) ? (red as Red) : pubs[0].red} ahora={utcALocal(new Date(), u.zonaHoraria)} zona={tzNombre(u.zonaHoraria)} />
        : <p className="empty">Esta pieza todavía no tiene publicaciones registradas.</p>}
      <p style={{ marginTop: 16 }}><Link className="ev-link" href={`/pieza/${p.id}`}>← Volver a la ficha</Link></p>
    </section>
  );
}
