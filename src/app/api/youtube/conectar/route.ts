import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { socioActual } from "@/lib/sesion";
import { YT_SCOPES } from "@/lib/publicar/youtube";

/** Un socio conecta el canal de YouTube de un espacio (?espacio=id): lleva al permiso de Google y vuelve a /api/youtube/callback. */
export async function GET(req: Request) {
  await socioActual();
  const url = new URL(req.url), origen = url.origin;
  const espacio = await db.espacio.findUnique({ where: { id: Number(url.searchParams.get("espacio")) || 1 } });
  if (!espacio) return Response.redirect(`${origen}/espacios`);
  const estado = randomBytes(16).toString("hex");
  const jar = await cookies();
  jar.set("yt_estado", estado, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  jar.set("yt_espacio", String(espacio.id), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" });
  const q = new URLSearchParams({
    client_id: process.env.YT_CLIENT_ID || process.env.AUTH_GOOGLE_ID || "",
    redirect_uri: `${origen}/api/youtube/callback`,
    response_type: "code", access_type: "offline", prompt: "consent select_account", include_granted_scopes: "true",
    scope: YT_SCOPES.join(" "), state: estado,
  });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}
