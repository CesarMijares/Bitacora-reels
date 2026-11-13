import { cookies } from "next/headers";
import { socioActual } from "@/lib/sesion";
import { ttCanjear } from "@/lib/publicar/tiktok";

export async function GET(req: Request) {
  await socioActual();
  const u = new URL(req.url);
  const jar = await cookies();
  const esperado = jar.get("tt_estado")?.value;
  const verificador = jar.get("tt_verificador")?.value ?? "";
  const espacioId = Number(jar.get("tt_espacio")?.value) || 1;
  jar.delete("tt_estado");
  jar.delete("tt_espacio");
  jar.delete("tt_verificador");
  const volver = (m: string) => Response.redirect(`${u.origin}/espacios/${espacioId}?tt=${encodeURIComponent(m)}#cuentas`);
  if (u.searchParams.get("error")) return volver(`No se conectó: ${u.searchParams.get("error_description") ?? u.searchParams.get("error")}`);
  if (!esperado || esperado !== u.searchParams.get("state")) return volver("La conexión expiró. Inténtalo de nuevo.");
  try {
    const cuenta = await ttCanjear(u.searchParams.get("code") ?? "", `${u.origin}/api/tiktok/callback`, verificador, espacioId);
    return volver(`TikTok conectado: ${cuenta}`);
  } catch (e) {
    return volver((e as Error).message);
  }
}
