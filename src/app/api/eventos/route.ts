import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { esDeLaminas, laminasDeNota, urlGuionLaminas, validarLaminas } from "@/lib/laminas";
import { registrarAvance } from "@/lib/registrar";

const Body = z.object({
  piezaId: z.number().int(),
  etapa: z.string(),
  estado: z.enum(["EN_CURSO", "EN_REVISION", "LISTO", "RECHAZADO"]),
  enlace: z.string().optional(),
  nota: z.string().optional(),
});

/**
 * Imágenes y carruseles: el guion que se manda a revisión tiene que traer un `laminas.json` válido
 * («Archivos: laminas=<url>» en la nota) y el diseño se entrega con sus láminas.
 */
async function errorLaminas(x: z.infer<typeof Body>): Promise<string | null> {
  if (x.estado !== "EN_REVISION" || (x.etapa !== "guion" && x.etapa !== "diseno")) return null;
  const p = await db.pieza.findUnique({ where: { id: x.piezaId }, select: { tipo: true } });
  if (!p || !esDeLaminas(p.tipo)) return null;
  if (x.etapa === "diseno") return laminasDeNota(x.nota).length ? null : "El diseño se entrega con «node bitacora.mjs entregar-laminas <id> lamina_01.png …» (POST /api/piezas/<id>/laminas).";
  const url = urlGuionLaminas(x.nota);
  if (!url) return "Sube laminas.json y pon su dirección en la nota: «Archivos: laminas=<url>».";
  const g = await fetch(url).then((r) => (r.ok ? r.json() : null), () => null);
  if (!g) return "No pude leer el laminas.json de la nota.";
  const v = validarLaminas(g, p.tipo);
  return v.ok ? null : `laminas.json no es válido: ${v.errores.join(" ")}`;
}

/** Muse registra avances de guion, narración, video, montaje, video final, texto y diseño. */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  const mal = await errorLaminas(b.data);
  if (mal) return json({ error: mal }, 422);
  try {
    const r = await registrarAvance(bot, b.data, "API", req.headers.get("x-forwarded-for")?.split(",")[0]);
    return json(r, 201);
  } catch (e) {
    return json({ error: (e as Error).message }, 422);
  }
}
