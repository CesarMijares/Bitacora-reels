import { cookies } from "next/headers";
import { socioActual } from "@/lib/sesion";
import { MANUAL_HTML } from "@/lib/manual-html";

export const dynamic = "force-dynamic";

/** Manual interactivo para socios. Solo con sesión; marca que el socio ya lo abrió (oculta el aviso de la barra lateral). */
export async function GET() {
  await socioActual();
  (await cookies()).set("manual_visto", "1", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 730 });
  return new Response(MANUAL_HTML, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Frame-Options": "SAMEORIGIN" },
  });
}
