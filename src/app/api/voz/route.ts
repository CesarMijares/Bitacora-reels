import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { producirVoz } from "@/lib/voz";

export const maxDuration = 60;

const Body = z.object({
  piezaId: z.number().int(),
  // Texto para ElevenLabs: una frase por línea, números escritos como se pronuncian, <break time="0.5s" /> entre frases.
  // Si falta, se usa el texto_elevenlabs.txt del guion aprobado.
  texto: z.string().min(20).max(5000).optional(),
});

/**
 * Voz de un reel 3D con el guion ya aprobado. La app llama a ElevenLabs, guarda el MP3 y la alineación por
 * carácter (para sincronizar boca, animaciones y subtítulos) y registra la etapa «Voz» como Lista.
 * Normalmente ya la pidió la propia app al aprobarse el guion; esta ruta queda para rehacerla con otro texto.
 */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  try {
    const r = await producirVoz(b.data.piezaId, { texto: b.data.texto, ip: req.headers.get("x-forwarded-for")?.split(",")[0] });
    return json(r, 201);
  } catch (e) {
    const m = (e as Error).message;
    const st = /no existe/.test(m) ? 404 : /ElevenLabs|leer|Blob/i.test(m) ? 502 : 422;
    return json({ error: m }, st);
  }
}
