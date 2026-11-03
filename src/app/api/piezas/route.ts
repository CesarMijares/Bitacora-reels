import { z } from "zod";
import { db } from "@/lib/db";
import { botDesdeToken, json } from "@/lib/api";
import { ESTADO_N, ETAPAS, TIPO_N, esVideo } from "@/lib/etapas";
import { actual, estadoEtapa, publicadas, redesDe } from "@/lib/estado";
import { piezasConEventos } from "@/lib/sesion";

/** Lista de piezas con su estado actual (para que Claude sepa qué sigue). */
export async function GET(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const ps = await piezasConEventos();
  return json(ps.map((p) => {
    const cur = actual(p);
    return {
      id: p.id, titulo: p.titulo, tipo: p.tipo, tipoNombre: TIPO_N[p.tipo], fechaPublicacion: p.fechaPublicacion.toISOString().slice(0, 10),
      redes: redesDe(p), publicadas: Object.keys(publicadas(p)), carpetaDrive: p.carpetaDrive,
      etapaActual: cur ? { clave: cur.et.k, nombre: cur.et.n, estado: cur.s, estadoNombre: ESTADO_N[cur.s] } : null,
      etapas: ETAPAS[p.tipo].map((e) => ({ clave: e.k, nombre: e.n, estado: estadoEtapa(p, e.k).s })),
    };
  }));
}

const Nueva = z.object({
  titulo: z.string().min(5),
  tipo: z.enum(["VIDEO_3D", "VIDEO_ATOM", "IMAGEN", "CARRUSEL"]),
  redes: z.array(z.enum(["INSTAGRAM", "TIKTOK", "YOUTUBE", "FACEBOOK", "LINKEDIN"])).min(1),
  fechaPublicacion: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  formato: z.string().default("Dato curioso"),
  duracionSeg: z.number().int().positive().optional(),
  laminas: z.number().int().positive().optional(),
  serie: z.string().optional(),
  parte: z.string().optional(),
  carpetaDrive: z.string().url().optional(),
});

/** Claude agrega piezas (por ejemplo, desde el calendario del mes). */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const b = Nueva.safeParse(await req.json().catch(() => null));
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  const d = b.data;
  const redes = esVideo(d.tipo) ? d.redes : d.redes.filter((r) => r !== "YOUTUBE");
  const p = await db.pieza.create({
    data: { ...d, redes, fechaPublicacion: new Date(d.fechaPublicacion + "T00:00:00Z"), creadoPorId: bot.id },
  });
  return json({ id: p.id }, 201);
}
