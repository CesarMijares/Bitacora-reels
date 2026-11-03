import Link from "next/link";
import { notFound } from "next/navigation";
import { FormEditar } from "@/components/FormEditar";
import { db } from "@/lib/db";
import { redesDe } from "@/lib/estado";
import { socioActual } from "@/lib/sesion";

export const dynamic = "force-dynamic";

// Trazabilidad Codex: página de edición para una pieza existente — 2026-11-03 09:13 America/Guayaquil.
export default async function EditarPiezaPage({ params }: { params: Promise<{ id: string }> }) {
  await socioActual();
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const pieza = await db.pieza.findUnique({ where: { id } });
  if (!pieza) notFound();

  return (
    <section>
      <h1>Editar pieza</h1>
      <p className="lead">Actualiza el título, las redes o la fecha de publicación. El historial de avances se conserva.</p>
      <FormEditar id={pieza.id} titulo={pieza.titulo} fecha={pieza.fechaPublicacion.toISOString().slice(0, 10)}
        redes={redesDe(pieza)} tipo={pieza.tipo} />
      <p style={{ marginTop: 12 }}><Link href={`/pieza/${pieza.id}`}>Volver a la pieza</Link></p>
    </section>
  );
}
