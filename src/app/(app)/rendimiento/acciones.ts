"use server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { socioActual } from "@/lib/sesion";
import { horariosDe } from "@/lib/horarios";
import { leerPrueba, nuevaPrueba, reemplazarHorario } from "@/lib/rendimiento";
import { rendimientoDe } from "@/lib/rendimiento-datos";
import type { Res } from "@/app/(app)/acciones";

/**
 * Un socio confirma la prueba que propone el aviso: el horario propuesto reemplaza al flojo durante 2 semanas.
 * La app nunca cambia los horarios sola. Las piezas que ya tenían hora la conservan.
 */
export async function accionProbarHorario(_: Res, f: FormData): Promise<Res> {
  const u = await socioActual();
  const e = await db.espacio.findUnique({ where: { id: Number(f.get("espacio")) } });
  if (!e) return { error: "El espacio no existe." };
  const { aviso, prueba } = await rendimientoDe(e);
  if (prueba) return { error: `Ya hay una prueba en curso (${prueba.propuesto} en lugar de ${prueba.flojo}).` };
  if (!aviso?.propuesto || aviso.horario !== f.get("flojo") || aviso.propuesto !== f.get("propuesto")) return { error: "La propuesta cambió. Recarga la página." };
  const p = nuevaPrueba({ ...aviso, propuesto: aviso.propuesto }, { id: u.id, nombre: u.name ?? u.email ?? "" }, new Date());
  await db.espacio.update({ where: { id: e.id }, data: { horarios: reemplazarHorario(horariosDe(e), p.flojo, p.propuesto), pruebaHorario: p } });
  revalidatePath("/", "layout");
  return { ok: `Prueba iniciada: durante 2 semanas las piezas nuevas salen a las ${p.propuesto} en lugar de las ${p.flojo}.` };
}

/** Cierra la prueba: «quedarse» deja el horario nuevo; «volver» repone el anterior (también sirve para cancelarla antes de tiempo). */
export async function accionCerrarPrueba(_: Res, f: FormData): Promise<Res> {
  await socioActual();
  const que = String(f.get("que") ?? "");
  const e = await db.espacio.findUnique({ where: { id: Number(f.get("espacio")) } });
  if (!e) return { error: "El espacio no existe." };
  const p = leerPrueba(e.pruebaHorario);
  if (!p) return { error: "No hay ninguna prueba en curso." };
  if (que !== "quedarse" && que !== "volver") return { error: "Elige quedarte con el horario nuevo o volver al anterior." };
  const horarios = que === "volver" ? reemplazarHorario(horariosDe(e), p.propuesto, p.flojo) : horariosDe(e);
  await db.espacio.update({ where: { id: e.id }, data: { horarios, pruebaHorario: Prisma.DbNull } });
  revalidatePath("/", "layout");
  return { ok: que === "volver" ? `Volvió el horario ${p.flojo}.` : `El horario ${p.propuesto} queda fijo.` };
}
