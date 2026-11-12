import { cookies } from "next/headers";
import { socioActual } from "@/lib/sesion";
import { ytCanjear } from "@/lib/publicar/youtube";

export async function GET(req: Request) {
  await socioActual();
  const u = new URL(req.url);
  const jar = await cookies();
  const esperado = jar.get("yt_estado")?.value;
  const espacioId = Number(jar.get("yt_espacio")?.value) || 1;
  jar.delete("yt_estado");
  jar.delete("yt_espacio");
  const volver = (m: string) => Response.redirect(`${u.origin}/espacios/${espacioId}?yt=${encodeURIComponent(m)}`);
  if (u.searchParams.get("error")) return volver(`No se conectó: ${u.searchParams.get("error")}`);
  if (!esperado || esperado !== u.searchParams.get("state")) return volver("La conexión expiró. Inténtalo de nuevo.");
  try {
    const canal = await ytCanjear(u.searchParams.get("code") ?? "", `${u.origin}/api/youtube/callback`, espacioId);
    return volver(`YouTube conectado: ${canal}`);
  } catch (e) {
    return volver((e as Error).message);
  }
}
