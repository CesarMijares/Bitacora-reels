import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Webhook de WhatsApp Cloud: Meta avisa si cada mensaje quedó enviado, entregado, leído o fallido (con el motivo).
 * Configuración en Meta: app → WhatsApp → Configuración → Webhook
 *   URL: https://TU-DOMINIO/api/whatsapp/webhook · Token de verificación: WHATSAPP_VERIFY_TOKEN · Campo: messages
 * Si se define META_APP_SECRET, se comprueba la firma de cada aviso.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const ok = u.searchParams.get("hub.mode") === "subscribe" && !!process.env.WHATSAPP_VERIFY_TOKEN
    && u.searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 }) : new Response("No autorizado", { status: 403 });
}

type Estado = { id: string; status: string; recipient_id?: string; errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[] };

export async function POST(req: Request) {
  const cuerpo = await req.text();
  const secreto = process.env.META_APP_SECRET;
  if (secreto) {
    const firma = req.headers.get("x-hub-signature-256") ?? "";
    const esperada = "sha256=" + createHmac("sha256", secreto).update(cuerpo).digest("hex");
    if (firma.length !== esperada.length || !timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return new Response("Firma no válida", { status: 401 });
  }
  let j: { entry?: { changes?: { field?: string; value?: { statuses?: Estado[] } }[] }[] };
  try { j = JSON.parse(cuerpo); } catch { return new Response("ok"); }
  const estados = (j.entry ?? []).flatMap((e) => e.changes ?? []).flatMap((c) => c.value?.statuses ?? []);
  for (const s of estados) {
    const error = s.errors?.map((e) => `${e.code ?? ""} ${e.title ?? e.message ?? ""}${e.error_data?.details ? `: ${e.error_data.details}` : ""}`.trim()).join(" · ") || null;
    await db.entregaWhatsApp.create({ data: { waId: s.id, estado: s.status, destino: s.recipient_id ?? null, error } });
  }
  // Meta reintenta si no respondemos 200 rápido
  return new Response("ok");
}
