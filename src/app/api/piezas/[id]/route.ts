import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { ESTADO_N, ETAPAS, TIPO_N } from "@/lib/etapas";
import { actual, estadoEtapa, redesDe } from "@/lib/estado";

/**
 * Ficha completa de una pieza para Claude: etapas, bitácora con notas y enlaces (por ejemplo, el motivo de un
 * rechazo o los archivos del guion aprobado) y el último enlace de cada etapa.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const id = Number((await params).id);
  const p = await db.pieza.findUnique({ where: { id }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, espacio: true } });
  if (!p) return json({ error: "La pieza no existe." }, 404);
  const cur = actual(p), e = p.espacio;
  return json({
    id: p.id, titulo: p.titulo, tipo: p.tipo, tipoNombre: TIPO_N[p.tipo], fechaPublicacion: p.fechaPublicacion.toISOString().slice(0, 10),
    // Perfil editorial del espacio: cómo escribir, qué estilo visual y qué música usar.
    espacio: { id: e.id, slug: e.slug, nombre: e.nombre, nicho: e.nicho, publico: e.publico, promesa: e.promesa, idioma: e.idioma, tono: e.tono,
      estilo: e.estilo, musica: e.musica, formatos: e.formatos, fuentes: e.fuentes, hashtags: e.hashtags, vozPropia: !!e.voz },
    formato: p.formato, duracionSeg: p.duracionSeg, laminas: p.laminas, serie: p.serie, parte: p.parte, carpetaDrive: p.carpetaDrive, redes: redesDe(p),
    // Escena 3D a medida (si Claude la subió); sin ella el trabajador de render usa la plantilla.
    escena: p.escena, escenaEn: p.escenaEn?.toISOString() ?? null,
    etapaActual: cur ? { clave: cur.et.k, nombre: cur.et.n, estado: cur.s, estadoNombre: ESTADO_N[cur.s] } : null,
    etapas: ETAPAS[p.tipo].map((e) => {
      const ultimoEnlace = [...p.eventos].reverse().find((x) => x.etapa === e.k && x.enlace)?.enlace ?? null;
      return { clave: e.k, nombre: e.n, estado: estadoEtapa(p, e.k).s, aprueba: !!e.aprueba, ultimoEnlace };
    }),
    eventos: p.eventos.map((e) => ({
      etapa: e.etapa, red: e.red, de: e.estadoAnterior, a: e.estadoNuevo, nota: e.nota, enlace: e.enlace,
      por: e.usuario.name, rol: e.usuario.rol, origen: e.origen, fecha: e.createdAt.toISOString(),
    })),
  });
}

const Textos = z.object({
  textos: z.object({
    INSTAGRAM: z.string().max(2200).optional(),
    FACEBOOK: z.string().max(5000).optional(),
    TIKTOK: z.string().max(2200).optional(),
    LINKEDIN: z.string().max(3000).optional(),
    YOUTUBE: z.object({ titulo: z.string().max(100), descripcion: z.string().max(4900) }).optional(),
  }),
});

/** Claude guarda los textos de publicación de cada red (de la skill publicar-reel). Los socios los pueden editar en la ficha. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const id = Number((await params).id);
  const b = Textos.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  const p = await db.pieza.findUnique({ where: { id } });
  if (!p) return json({ error: "La pieza no existe." }, 404);
  await db.$transaction([
    db.pieza.update({ where: { id }, data: { textos: b.data.textos } }),
    db.cambioPieza.create({ data: { piezaId: id, usuarioId: bot.id, campo: "Textos de publicación", antes: p.textos ? "(anteriores)" : null, despues: Object.keys(b.data.textos).join(", ") } }),
  ]);
  return json({ ok: true });
}
