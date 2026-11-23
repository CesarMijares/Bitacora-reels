import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";

const Body = z.union([
  z.object({
    destino: z.literal("pieza").optional(),
    piezaId: z.number().int(),
    archivo: z.string().regex(/^[a-z0-9_-]{1,60}\.(mp4|jpg|png|srt|json|md|txt|html)$/i, "Nombre de archivo no válido."),
  }),
  // Versión nueva del motor de reels 3D: la producción diaria baja siempre el .zip más reciente de «motor/».
  z.object({
    destino: z.literal("motor"),
    archivo: z.string().regex(/^motor-reels-3d-v\d{1,3}\.zip$/, "El motor se sube como motor-reels-3d-vN.zip."),
  }),
]);

const TIPOS: Record<string, string> = { mp4: "video/mp4", jpg: "image/jpeg", png: "image/png", srt: "text/plain", json: "application/json", md: "text/markdown", txt: "text/plain", html: "text/html" };

/**
 * Da a Claude un permiso de subida de una hora para un archivo de la pieza (video final, portada…).
 * Claude sube el archivo directo a Vercel Blob con ese permiso y luego registra el avance con la URL.
 */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ error: "Falta conectar Vercel Blob al proyecto (BLOB_READ_WRITE_TOKEN)." }, 500);
  if (b.data.destino === "motor") {
    const pathname = `motor/${b.data.archivo}`;
    const token = await generateClientTokenFromReadWriteToken({
      pathname, addRandomSuffix: true, allowedContentTypes: ["application/zip"], maximumSizeInBytes: 300 * 1024 * 1024,
      validUntil: Date.now() + 60 * 60 * 1000,
    });
    return json({ pathname, token, contentType: "application/zip" }, 201);
  }
  if (!(await db.pieza.findUnique({ where: { id: b.data.piezaId } }))) return json({ error: "La pieza no existe." }, 404);
  const ext = b.data.archivo.split(".").pop()!.toLowerCase();
  const pathname = `piezas/${b.data.piezaId}/${b.data.archivo}`;
  const token = await generateClientTokenFromReadWriteToken({
    pathname, addRandomSuffix: true, allowedContentTypes: [TIPOS[ext]], maximumSizeInBytes: 300 * 1024 * 1024,
    validUntil: Date.now() + 60 * 60 * 1000,
  });
  return json({ pathname, token, contentType: TIPOS[ext] }, 201);
}
