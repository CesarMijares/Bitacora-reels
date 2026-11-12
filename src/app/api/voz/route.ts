import { put } from "@vercel/blob";
import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { generarVoz } from "@/lib/elevenlabs";
import { estadoEtapa } from "@/lib/estado";
import { registrarAvance } from "@/lib/registrar";

export const maxDuration = 60;

const Body = z.object({
  piezaId: z.number().int(),
  // Texto para ElevenLabs: una frase por línea, números escritos como se pronuncian, <break time="0.5s" /> entre frases.
  texto: z.string().min(20).max(5000),
});

/**
 * Claude pide la voz de un reel 3D con el guion ya aprobado. La app llama a ElevenLabs, guarda el MP3 y la
 * alineación por carácter (para sincronizar boca, animaciones y subtítulos) y registra la etapa «Voz» como Lista.
 */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  const p = await db.pieza.findUnique({ where: { id: b.data.piezaId }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, espacio: true } });
  if (!p) return json({ error: "La pieza no existe." }, 404);
  if (p.tipo !== "VIDEO_3D") return json({ error: "La voz automática es para videos 3D." }, 422);
  if (estadoEtapa(p, "guion").s !== "LISTO") return json({ error: "El guion todavía no está aprobado por un socio." }, 422);

  try {
    const v = await generarVoz(b.data.texto, p.espacio.voz);
    const base = `piezas/${p.id}/voz`;
    const audio = await put(`${base}.mp3`, v.mp3, { access: "public", contentType: "audio/mpeg", addRandomSuffix: true });
    const alin = await put(`${base}.json`, JSON.stringify(v.alineacion), { access: "public", contentType: "application/json", addRandomSuffix: true });
    const r = await registrarAvance(bot, {
      piezaId: p.id, etapa: "voz", estado: "LISTO", enlace: audio.url,
      nota: `Voz generada por API (${v.modelo}), ${v.duracion.toFixed(1)} s.`,
    }, "API", req.headers.get("x-forwarded-for")?.split(",")[0]);
    return json({ audio: audio.url, alineacion: alin.url, duracion: v.duracion, mensaje: r.mensaje }, 201);
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
}
