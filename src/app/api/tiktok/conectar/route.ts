import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { socioActual } from "@/lib/sesion";
import { ttUrlAutorizar } from "@/lib/publicar/tiktok";

/** Un socio conecta la cuenta de TikTok de un espacio (?espacio=id): lleva al permiso de TikTok y vuelve a /api/tiktok/callback. */
export async function GET(req: Request) {
  await socioActual();
  const url = new URL(req.url), origen = url.origin;
  const espacio = await db.espacio.findUnique({ where: { id: Number(url.searchParams.get("espacio")) || 1 } });
  if (!espacio) return Response.redirect(`${origen}/espacios`);
  const estado = randomBytes(16).toString("hex");
  // PKCE: TikTok documenta el desafío como el SHA-256 del verificador en hexadecimal.
  const verificador = randomBytes(48).toString("base64url");
  const desafio = createHash("sha256").update(verificador).digest("hex");
  const jar = await cookies();
  const opc = { httpOnly: true, secure: true, sameSite: "lax", maxAge: 600, path: "/" } as const;
  jar.set("tt_estado", estado, opc);
  jar.set("tt_espacio", String(espacio.id), opc);
  jar.set("tt_verificador", verificador, opc);
  return Response.redirect(ttUrlAutorizar(`${origen}/api/tiktok/callback`, estado, desafio));
}
