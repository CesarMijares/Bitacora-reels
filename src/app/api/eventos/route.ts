import { z } from "zod";
import { botDesdeToken, json } from "@/lib/api";
import { registrarAvance } from "@/lib/registrar";

const Body = z.object({
  piezaId: z.number().int(),
  etapa: z.string(),
  estado: z.enum(["EN_CURSO", "EN_REVISION", "LISTO", "RECHAZADO"]),
  enlace: z.string().optional(),
  nota: z.string().optional(),
});

/** Muse registra avances de guion, narración, video, montaje, texto y diseño. */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  try {
    const r = await registrarAvance(bot, b.data, "API", req.headers.get("x-forwarded-for")?.split(",")[0]);
    return json(r, 201);
  } catch (e) {
    return json({ error: (e as Error).message }, 422);
  }
}
