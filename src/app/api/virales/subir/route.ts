import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { MAX_MB } from "@/lib/viral";

/** Subida directa del navegador a Vercel Blob (videos virales). Solo socios con sesión; solo MP4 o MOV. */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const r = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (pathname) => {
        const s = await auth();
        const u = s?.user?.id ? await db.user.findUnique({ where: { id: s.user.id } }) : null;
        if (!u || u.rol !== "SOCIO" || !u.activo) throw new Error("Inicia sesión para subir videos.");
        if (!/^virales\/[a-z0-9-]{1,80}\.(mp4|mov)$/.test(pathname)) throw new Error("Nombre de archivo no válido.");
        return { allowedContentTypes: ["video/mp4", "video/quicktime"], maximumSizeInBytes: MAX_MB * 1024 * 1024, addRandomSuffix: true };
      },
    });
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
