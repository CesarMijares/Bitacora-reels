import { botDesdeToken, json } from "@/lib/api";
import { avanzarPublicaciones } from "@/lib/publicar";

export const maxDuration = 60;

/**
 * Avanza la publicación automática (Instagram, Facebook, YouTube; TikTok queda a mano).
 * La tarea programada de las 19:00 la llama varias veces hasta que «pendientes» llega a 0.
 */
export async function POST(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  return json(await avanzarPublicaciones());
}
