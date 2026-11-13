import { botDesdeToken, json } from "@/lib/api";
import { avanzarPublicaciones } from "@/lib/publicar";

export const maxDuration = 60;

/**
 * Avanza la publicación automática (Instagram, Facebook, YouTube y TikTok).
 * Publica las piezas aprobadas cuya hora (`publicarEn`) ya llegó. La tarea programada la llama desde 15 minutos
 * antes de cada horario hasta que «esperando» queda vacío y «pendientes» llega a 0.
 * Respuesta: `pasos` (lo que avanzó en esta llamada), `pendientes` (redes todavía «procesando»),
 * `medidas` (publicaciones a las que se les tomaron las métricas de 24 h o 72 h en esta llamada),
 * `esperando` (piezas que salen en los próximos 75 minutos, con su hora) y `proximas` (las 5 publicaciones siguientes).
 */
export async function POST(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  return json(await avanzarPublicaciones());
}
