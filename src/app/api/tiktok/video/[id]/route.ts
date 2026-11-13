import { db } from "@/lib/db";
import { esVideoSubido } from "@/lib/etapas";
import { ttFirmaValida } from "@/lib/publicar/tiktok";

export const maxDuration = 60;

/**
 * Sirve el video final de una pieza desde nuestro dominio, sin redirecciones, para que TikTok lo baje con
 * PULL_FROM_URL (solo acepta direcciones de un dominio verificado). La dirección va firmada: la genera /api/publicar.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || !ttFirmaValida(id, new URL(req.url).searchParams.get("f") ?? "")) return new Response("No encontrado", { status: 404 });
  const ev = await db.evento.findFirst({ where: { piezaId: id, etapa: "video", enlace: { not: null } }, orderBy: { createdAt: "desc" } });
  if (!ev?.enlace || !esVideoSubido(ev.enlace)) return new Response("No encontrado", { status: 404 });
  const rango = req.headers.get("range");
  const r = await fetch(ev.enlace, { headers: rango ? { Range: rango } : undefined });
  if (!r.ok || !r.body) return new Response("No pude leer el video", { status: 502 });
  const h = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, no-store" });
  for (const k of ["content-length", "content-range"]) { const v = r.headers.get(k); if (v) h.set(k, v); }
  return new Response(r.body, { status: r.status, headers: h });
}
