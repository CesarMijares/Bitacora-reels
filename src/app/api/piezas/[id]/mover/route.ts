import { revalidatePath } from "next/cache";
import { z } from "zod";
import { json } from "@/lib/api";
import { moverPieza } from "@/lib/mover";
import { socioDeSesion } from "@/lib/sesion";

const Body = z.object({
  destino: z.string().min(1).max(20),
  nota: z.string().max(2000).optional(),
  desde: z.string().max(20).optional(),
});

/**
 * Mueve una pieza a otra columna del «Flujo de producción» (arrastrar y soltar, o el menú «Mover a…»).
 * Solo socios con sesión: el token de Claude no sirve aquí, porque mover hacia adelante es aprobar.
 * 409 si la regla ya no lo permite con los datos frescos; 422 si falta la nota al devolver.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await socioDeSesion();
  if (!u) return json({ error: "Solo los socios con sesión iniciada pueden mover piezas." }, 401);
  const id = Number((await params).id);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(id) || !b.success) return json({ error: "Indica a qué etapa mover la pieza." }, 400);
  const r = await moverPieza(u, id, b.data, req.headers.get("x-forwarded-for")?.split(",")[0]);
  if (r.status === 200) revalidatePath("/", "layout");
  return json(r.cuerpo, r.status);
}
