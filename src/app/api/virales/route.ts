import type { EstadoViral } from "@prisma/client";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { formatosDe } from "@/lib/espacios-datos";

const perfil = (e: { id: number; slug: string; nombre: string; nicho: string; publico: string; promesa: string; idioma: string; tono: string; estilo: string; formatos: unknown }) =>
  ({ id: e.id, slug: e.slug, nombre: e.nombre, nicho: e.nicho, publico: e.publico, promesa: e.promesa, idioma: e.idioma, tono: e.tono, estilo: e.estilo, formatos: formatosDe(e) });

/**
 * Virales por analizar (para la tarea de Claude que corre cada hora). ?estado=PENDIENTE (por defecto) | ANALIZANDO | LISTO | ERROR.
 * Incluye los espacios activos: el análisis propone una adaptación para cada uno.
 */
export async function GET(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const estado = (new URL(req.url).searchParams.get("estado") ?? "PENDIENTE").toUpperCase();
  if (!["PENDIENTE", "ANALIZANDO", "LISTO", "ERROR"].includes(estado)) return json({ error: "Estado no válido." }, 400);
  const [vs, espacios] = await Promise.all([
    db.viral.findMany({ where: { estado: estado as EstadoViral }, include: { espacio: true }, orderBy: { createdAt: "asc" }, take: 20 }),
    db.espacio.findMany({ where: { activo: true }, orderBy: { id: "asc" } }),
  ]);
  return json({
    virales: vs.map((v) => ({ id: v.id, titulo: v.titulo, videoUrl: v.videoUrl, duracionSeg: v.duracionSeg, vistas: v.vistas, origen: v.origen, nota: v.nota,
      intentos: v.intentos, espacioDestino: perfil(v.espacio), transcrito: !!v.transcripcion })),
    espacios: espacios.map(perfil),
  });
}
