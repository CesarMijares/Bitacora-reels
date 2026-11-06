import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";

const Body = z.object({
  piezaId: z.number().int(),
  archivo: z.string().regex(/^[a-z0-9_-]{1,60}\.(mp4|jpg|png|srt|json|md|txt)$/i, "Nombre de archivo no válido."),
});

const TIPOS: Record<string, string> = { mp4: "video/mp4", jpg: "image/jpeg", png: "image/png", srt: "text/plain", json: "application/json", md: "text/markdown", txt: "text/plain" };

/**
 * Da a Claude un permiso de subida de una hora para un archivo de la pieza (video final, portada…).
 * Claude sube el archivo directo a Vercel Blob con ese permiso y luego registra el avance con la URL.
 */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  if (!(await db.pieza.findUnique({ where: { id: b.data.piezaId } }))) return json({ error: "La pieza no existe." }, 404);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ error: "Falta conectar Vercel Blob al proyecto (BLOB_READ_WRITE_TOKEN)." }, 500);
  const ext = b.data.archivo.split(".").pop()!.toLowerCase();
  const pathname = `piezas/${b.data.piezaId}/${b.data.archivo}`;
  const token = await generateClientTokenFromReadWriteToken({
    pathname, addRandomSuffix: true, allowedContentTypes: [TIPOS[ext]], maximumSizeInBytes: 300 * 1024 * 1024,
    validUntil: Date.now() + 60 * 60 * 1000,
  });
  return json({ pathname, token, contentType: TIPOS[ext] }, 201);
}
