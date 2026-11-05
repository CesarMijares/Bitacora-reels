import { notFound } from "next/navigation";
import { FormEditar } from "@/components/FormEditar";
import { db } from "@/lib/db";
import { esVideo } from "@/lib/etapas";
import { redesDe } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";
import type { Red } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function EditarPiezaPage({ params }: { params: Promise<{ id: string }> }) {
  await socioActual();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const p = await db.pieza.findUnique({
    where: { id },
    include: { eventos: { where: { etapa: "publica", estadoNuevo: "LISTO", red: { not: null } }, select: { red: true } } },
  });
  if (!p) notFound();
  return (
    <section>
      <h1>Editar pieza</h1>
      <p className="lead">Cambia los datos de la pieza. Cada cambio queda registrado con tu nombre y la hora, y la bitácora de avances no se toca.</p>
      <FormEditar p={{
        id: p.id, titulo: p.titulo, fecha: p.fechaPublicacion.toISOString().slice(0, 10), redes: redesDe(p), tipo: p.tipo,
        formato: p.formato, medida: esVideo(p.tipo) ? p.duracionSeg : p.laminas, serie: [p.serie, p.parte].filter(Boolean).join(" "),
        carpeta: p.carpetaDrive ?? "", publicadas: p.eventos.flatMap((e) => (e.red ? [e.red as Red] : [])),
      }} />
    </section>
  );
}
