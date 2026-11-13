import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { errorEntrega, esDeLaminas, notaLaminas } from "@/lib/laminas";
import { registrarAvance } from "@/lib/registrar";

const Body = z.object({ urls: z.array(z.string().url()).min(1).max(10), nota: z.string().max(1000).optional() });

/**
 * Entrega del arte final de una imagen o un carrusel (`node bitacora.mjs entregar-laminas <id> lamina_01.png …`):
 * recibe las direcciones de las láminas ya subidas a Blob, en orden, y deja «Arte final» En revisión.
 * La ficha y la bandeja muestran la galería; cuando un socio la aprueba, la pieza recibe su horario.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const id = Number((await params).id);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: "Envía { urls: [las láminas en orden], nota? } (de 1 a 10 imágenes)." }, 400);
  const p = await db.pieza.findUnique({ where: { id } });
  if (!p) return json({ error: "La pieza no existe." }, 404);
  if (!esDeLaminas(p.tipo)) return json({ error: "Las láminas son para piezas de tipo imagen o carrusel." }, 422);
  const mal = errorEntrega(b.data.urls, p.tipo, id);
  if (mal) return json({ error: mal }, 422);
  try {
    const r = await registrarAvance(bot, { piezaId: id, etapa: "arte", estado: "EN_REVISION", enlace: b.data.urls[0], nota: notaLaminas(b.data.urls, b.data.nota) },
      "API", req.headers.get("x-forwarded-for")?.split(",")[0]);
    return json({ ...r, laminas: b.data.urls.length }, 201);
  } catch (e) {
    return json({ error: (e as Error).message }, 422);
  }
}
