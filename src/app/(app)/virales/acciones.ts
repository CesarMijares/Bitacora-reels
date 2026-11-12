"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { socioActual } from "@/lib/sesion";
import { FORMATOS } from "@/lib/etapas";
import { utcALocal } from "@/lib/estado";
import { AnalisisSchema, ORIGENES } from "@/lib/viral";
import type { Res } from "@/app/(app)/acciones";

const Nuevo = z.object({
  videoUrl: z.string().regex(/^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/virales\/[^?#]+\.(mp4|mov)$/i, "El video no se subió bien. Vuelve a intentarlo."),
  titulo: z.string().trim().min(3, "Escribe un título corto para reconocer el video.").max(200),
  origen: z.enum(ORIGENES).optional(),
  vistas: z.string().trim().max(40).optional(),
  nota: z.string().trim().max(2000).optional(),
  espacioId: z.coerce.number().int().positive(),
  duracionSeg: z.coerce.number().min(0).max(3 * 3600).optional(),
});

/** Registra un viral ya subido a Blob: queda En cola para la revisión de cada hora. */
export async function accionCrearViral(d: Record<string, unknown>): Promise<{ id?: number; error?: string }> {
  const u = await socioActual();
  const r = Nuevo.safeParse(d);
  if (!r.success) return { error: r.error.issues[0].message };
  const e = await db.espacio.findUnique({ where: { id: r.data.espacioId } });
  if (!e?.activo) return { error: "Elige un espacio activo." };
  const v = await db.viral.create({
    data: { ...r.data, vistas: r.data.vistas || null, nota: r.data.nota || null, origen: r.data.origen ?? null, creadoPorId: u.id },
  });
  revalidatePath("/virales");
  return { id: v.id };
}

/** Vuelve a poner en cola un viral que dio error. */
export async function accionReintentarViral(f: FormData) {
  await socioActual();
  const id = Number(f.get("id"));
  await db.viral.updateMany({ where: { id, estado: "ERROR" }, data: { estado: "PENDIENTE", error: null } });
  revalidatePath(`/virales/${id}`);
}

/** Primer día desde mañana (hora de Ecuador) sin pieza en ese espacio. */
async function diaLibre(espacioId: number) {
  const hoy = new Date(`${utcALocal(new Date(), "America/Guayaquil").slice(0, 10)}T00:00:00Z`);
  const ocupadas = new Set((await db.pieza.findMany({
    where: { espacioId, fechaPublicacion: { gt: hoy } }, select: { fechaPublicacion: true },
  })).map((p) => p.fechaPublicacion.toISOString().slice(0, 10)));
  for (let i = 1; i <= 120; i++) {
    const d = new Date(+hoy + i * 864e5).toISOString().slice(0, 10);
    if (!ocupadas.has(d)) return d;
  }
  return new Date(+hoy + 864e5).toISOString().slice(0, 10);
}

/**
 * Convierte el viral en una pieza Video 3D del espacio elegido, con la idea ya aprobada por quien la crea
 * (la adaptación va en la nota). Claude escribe el guion en su próxima ronda de producción.
 */
export async function accionPiezaDesdeViral(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const id = Number(f.get("id")), espacioId = Number(f.get("espacioId"));
  const v = await db.viral.findUnique({ where: { id } });
  if (!v || v.estado !== "LISTO") return { error: "El viral todavía no está analizado." };
  if (v.piezaId) return { error: "Este viral ya se convirtió en una pieza." };
  const a = AnalisisSchema.safeParse(v.analisis);
  if (!a.success) return { error: "El análisis guardado no tiene el formato esperado." };
  const ad = a.data.adaptaciones.find((x) => x.espacioId === espacioId);
  if (!ad) return { error: "No hay una adaptación para ese espacio." };
  const e = await db.espacio.findUnique({ where: { id: espacioId } });
  if (!e?.activo) return { error: "Elige un espacio activo." };

  const fecha = await diaLibre(espacioId);
  const formato = (FORMATOS as readonly string[]).includes(ad.formato ?? "") ? ad.formato! : "Dato curioso";
  const nota = [
    `Idea basada en el viral #${v.id} «${v.titulo}»${v.vistas ? ` (${v.vistas} vistas)` : ""}.`,
    `Gancho: ${ad.gancho}`,
    `Estructura a conservar: ${ad.estructura}`,
    `Edición del original: ${[a.data.edicion.planoMedioSeg && `plano medio ${a.data.edicion.planoMedioSeg} s`, a.data.edicion.aprovechable].filter(Boolean).join(" · ") || "ver análisis"}`,
    "No se usan clips, voz, música ni frases del original: guion nuevo con datos verificados.",
  ].join("\n");
  const p = await db.$transaction(async (tx) => {
    const p = await tx.pieza.create({
      data: { titulo: ad.titulo.slice(0, 200), tipo: "VIDEO_3D", redes: ["INSTAGRAM", "TIKTOK", "YOUTUBE", "FACEBOOK"], formato,
        fechaPublicacion: new Date(`${fecha}T00:00:00Z`), duracionSeg: ad.duracionSeg ?? 90, creadoPorId: u.id, espacioId },
    });
    await tx.evento.create({ data: { piezaId: p.id, etapa: "idea", usuarioId: u.id, estadoAnterior: "PENDIENTE", estadoNuevo: "LISTO", nota, origen: "WEB" } });
    await tx.viral.update({ where: { id: v.id }, data: { piezaId: p.id } });
    return p;
  });
  revalidatePath("/", "layout");
  redirect(`/pieza/${p.id}`);
}
