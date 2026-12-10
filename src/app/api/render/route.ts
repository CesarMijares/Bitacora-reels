import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { estadoEtapa } from "@/lib/estado";
import { archivosGuion, archivosVoz, esUrlBlob, estaTomado, queFalta, RENDER_VENCE_MS } from "@/lib/render-cola";
import { vocesPendientes } from "@/lib/voz";

export const maxDuration = 300;

const piezasVideo = () =>
  db.pieza.findMany({
    where: { tipo: { in: ["EPISODIO_LARGO", "SHORT_YT"] } },
    include: { eventos: { orderBy: { createdAt: "asc" } }, espacio: { select: { slug: true, musica: true } } },
    orderBy: [{ fechaPublicacion: "asc" }, { id: "asc" }],
  });

const datos = (r: Prisma.JsonValue | null) => (r && typeof r === "object" && !Array.isArray(r) ? (r as Record<string, unknown>) : {});

/**
 * Cola del trabajador de render (corre en la laptop de un socio) y de la voz automática (legado Reels 3D).
 * GET → piezas de video que esperan voz o render, con los archivos que necesita el motor.
 * En Crónicas la cola queda vacía: no hay etapa «voz» ni render en laptop (ver src/lib/render-cola.ts).
 */
export async function GET(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const ahora = new Date();
  const cola = (await piezasVideo())
    .map((p) => ({ p, falta: queFalta(p, p.escenaEn) }))
    .filter((x) => x.falta !== "nada")
    .map(({ p, falta }) => {
      const r = datos(p.render), v = estadoEtapa(p, "video");
      return {
        id: p.id, titulo: p.titulo, fechaPublicacion: p.fechaPublicacion.toISOString().slice(0, 10), espacio: p.espacio.slug,
        duracionSeg: p.duracionSeg, falta,
        ...archivosGuion(p), ...archivosVoz(p),
        escena: p.escena, escenaEn: p.escenaEn?.toISOString() ?? null,
        // Nota del rechazo del video, para que el trabajador la deje en la bitácora al reentregar.
        rechazo: v.s === "RECHAZADO" ? (v.last as { nota?: string | null } | null)?.nota ?? null : null,
        tomado: estaTomado(p.renderTomado, ahora) ? { desde: p.renderTomado!.toISOString(), equipo: r.equipo ?? null } : null,
        error: (r.error as string) ?? null, vozError: (r.vozError as string) ?? null,
      };
    });
  return json({ cola, voz: cola.filter((x) => x.falta === "voz").length, render: cola.filter((x) => x.falta === "render").length });
}

const Body = z.discriminatedUnion("accion", [
  // Genera las voces que falten (guion aprobado sin voz), hasta `max`. Se detiene si ElevenLabs no tiene crédito.
  z.object({ accion: z.literal("voces"), max: z.number().int().min(1).max(10).default(3) }),
  // El trabajador toma una pieza para renderizarla (nadie más la toma durante 3 horas).
  z.object({ accion: z.literal("tomar"), piezaId: z.number().int(), equipo: z.string().max(60).default("laptop") }),
  // La suelta: terminó (ya entregó con /api/eventos) o falló (con el error, que se ve en la ficha).
  z.object({ accion: z.literal("soltar"), piezaId: z.number().int(), error: z.string().max(400).optional() }),
  // Muse sube la escena a medida (scene_body.html) en vez de renderizar; el trabajador la usa en lugar de la plantilla.
  z.object({ accion: z.literal("escena"), piezaId: z.number().int(), url: z.string().url() }),
]);

export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  const x = b.data;

  if (x.accion === "voces") return json(await vocesPendientes(x.max));

  const p = await db.pieza.findUnique({ where: { id: x.piezaId }, include: { eventos: { orderBy: { createdAt: "asc" } } } });
  if (!p) return json({ error: "La pieza no existe." }, 404);
  const r = datos(p.render);

  if (x.accion === "tomar") {
    if (queFalta(p, p.escenaEn) !== "render") return json({ error: "Esta pieza no espera render (revisa voz y video final)." }, 409);
    const ahora = new Date();
    const ok = await db.pieza.updateMany({
      where: { id: p.id, OR: [{ renderTomado: null }, { renderTomado: { lt: new Date(+ahora - RENDER_VENCE_MS) } }] },
      data: { renderTomado: ahora, render: { ...r, equipo: x.equipo, error: null, errorEn: null } },
    });
    if (!ok.count) return json({ error: "Otro equipo ya está renderizando esta pieza." }, 409);
    return json({ ok: true, desde: ahora.toISOString() });
  }

  if (x.accion === "soltar") {
    await db.pieza.update({
      where: { id: p.id },
      data: { renderTomado: null, render: x.error ? { ...r, error: x.error, errorEn: new Date().toISOString() } : { ...r, error: null, errorEn: null } },
    });
    return json({ ok: true });
  }

  // escena
  if (!esUrlBlob(x.url) || !/\.html$/i.test(new URL(x.url).pathname)) return json({ error: "La escena se sube primero a Blob (node bitacora.mjs subir <id> escena.html)." }, 422);
  await db.$transaction([
    db.pieza.update({ where: { id: p.id }, data: { escena: x.url, escenaEn: new Date() } }),
    db.cambioPieza.create({ data: { piezaId: p.id, usuarioId: bot.id, campo: "Escena 3D", antes: p.escena ? "(anterior)" : "plantilla", despues: "a medida" } }),
  ]);
  return json({ ok: true, mensaje: "Escena guardada: el trabajador de render la usará en el próximo video de esta pieza." });
}
