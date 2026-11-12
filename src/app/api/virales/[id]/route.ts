import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { AnalisisSchema } from "@/lib/viral";

const Cuerpo = z.union([
  z.object({ estado: z.literal("ANALIZANDO") }),
  z.object({ analisis: z.unknown() }),
  z.object({ error: z.string().trim().min(1).max(2000) }),
]);

/** Ficha de un viral para Claude (con la transcripción si ya existe). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const v = await db.viral.findUnique({ where: { id: Number((await params).id) } });
  if (!v) return json({ error: "El viral no existe." }, 404);
  return json(v);
}

/**
 * Claude avanza un viral:
 *  - { "estado": "ANALIZANDO" } lo toma (solo si está En cola, o si quedó Analizando hace más de 2 horas).
 *  - { "analisis": {...} } guarda el análisis (se valida el formato) y lo deja Analizado.
 *  - { "error": "..." } lo deja en Error con el motivo.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const id = Number((await params).id);
  const b = Cuerpo.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: "Manda { estado: \"ANALIZANDO\" }, { analisis } o { error }." }, 400);
  const v = await db.viral.findUnique({ where: { id } });
  if (!v) return json({ error: "El viral no existe." }, 404);

  if ("estado" in b.data) {
    const r = await db.viral.updateMany({
      where: { id, OR: [{ estado: "PENDIENTE" }, { estado: "ANALIZANDO", updatedAt: { lt: new Date(Date.now() - 2 * 3600e3) } }] },
      data: { estado: "ANALIZANDO", intentos: { increment: 1 }, error: null },
    });
    return r.count ? json({ ok: true }) : json({ error: "Ese viral ya lo está analizando otra sesión o ya está listo." }, 409);
  }
  if ("error" in b.data) {
    await db.viral.update({ where: { id }, data: { estado: "ERROR", error: b.data.error } });
    return json({ ok: true });
  }
  const a = AnalisisSchema.safeParse(b.data.analisis);
  if (!a.success) {
    const i = a.error.issues[0];
    return json({ error: `Análisis no válido en «${i.path.join(".")}»: ${i.message}` }, 422);
  }
  const espacios = new Set((await db.espacio.findMany({ select: { id: true } })).map((e) => e.id));
  const malo = a.data.adaptaciones.find((x) => !espacios.has(x.espacioId));
  if (malo) return json({ error: `La adaptación apunta a un espacio que no existe (${malo.espacioId}).` }, 422);
  await db.viral.update({ where: { id }, data: { analisis: a.data, estado: "LISTO", error: null, analizadoEn: new Date() } });
  return json({ ok: true });
}
