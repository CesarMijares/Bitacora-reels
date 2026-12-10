import sharp from "sharp";
import { db } from "@/lib/db";
import { laminasDe } from "@/lib/laminas";

export const maxDuration = 30;

/**
 * Sirve la lámina `n` (desde 1) del arte final de una pieza como JPEG, desde nuestro dominio y sin redirecciones.
 * Es la dirección que leen Instagram y TikTok al publicar: TikTok solo baja fotos de un dominio verificado y
 * ninguna de las dos acepta PNG, que es como las entrega el motor. Son las mismas imágenes que se publican.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const m = /^(\d{1,2})(\.jpe?g)?$/i.exec(n);
  const piezaId = Number(id);
  if (!m || !Number.isInteger(piezaId)) return new Response("No encontrado", { status: 404 });
  const eventos = await db.evento.findMany({ where: { piezaId, etapa: "diseno" }, orderBy: { createdAt: "asc" }, select: { etapa: true, nota: true, estadoNuevo: true } });
  const url = laminasDe({ eventos })[Number(m[1]) - 1];
  if (!url) return new Response("No encontrado", { status: 404 });
  const r = await fetch(url);
  if (!r.ok) return new Response("No pude leer la lámina", { status: 502 });
  const original = Buffer.from(await r.arrayBuffer());
  const jpg = /\.jpe?g$/i.test(url) ? original : await sharp(original).flatten({ background: "#000000" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Content-Length": String(jpg.length), "Cache-Control": "public, max-age=3600" } });
}
