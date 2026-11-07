/**
 * Envía un aviso por la API de WhatsApp Cloud (Meta) con una plantilla de utilidad aprobada.
 * La plantilla debe tener UN parámetro de cuerpo ({{1}}) donde va el texto del aviso.
 * Sin WHATSAPP_TOKEN y WHATSAPP_PHONE_NUMBER_ID no envía nada: el aviso queda guardado en la bitácora.
 */
export async function enviarWhatsApp(telefono: string, texto: string): Promise<{ ok: boolean; error?: string; waId?: string }> {
  const token = process.env.WHATSAPP_TOKEN, phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) return { ok: false, error: "WhatsApp sin configurar (solo registrado)" };
  const to = telefono.replace(/[^\d]/g, "");
  if (!to) return { ok: false, error: "El socio no tiene teléfono" };
  // Los parámetros de plantilla no admiten saltos de línea: se unen con " · "
  const cuerpo = texto.replace(/\n+/g, " · ").slice(0, 1000);
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: process.env.WHATSAPP_TEMPLATE || "aviso_bitacora",
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "es" },
          components: [{ type: "body", parameters: [{ type: "text", text: cuerpo }] }],
        },
      }),
    });
    if (!r.ok) return { ok: false, error: `Meta respondió ${r.status}: ${(await r.text()).slice(0, 300)}` };
    const j = (await r.json().catch(() => ({}))) as { messages?: { id?: string }[] };
    return { ok: true, waId: j.messages?.[0]?.id };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
