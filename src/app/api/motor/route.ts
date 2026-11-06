import { list } from "@vercel/blob";
import { botDesdeToken, json } from "@/lib/api";

/**
 * Enlace al motor de reels 3D más reciente (el .zip subido a Vercel Blob en la carpeta «motor/»).
 * Las sesiones programadas de Claude lo bajan de aquí antes de producir.
 */
export async function GET(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const { blobs } = await list({ prefix: "motor/" });
  const zips = blobs.filter((b) => b.pathname.endsWith(".zip")).sort((a, b) => +new Date(b.uploadedAt) - +new Date(a.uploadedAt));
  if (!zips.length) return json({ error: "Sube el motor (.zip) a Vercel Blob en la carpeta «motor/»." }, 404);
  return json({ url: zips[0].url, nombre: zips[0].pathname, subido: zips[0].uploadedAt, bytes: zips[0].size });
}
