import { z } from "zod";
import { db } from "@/lib/db";
import { botDesdeToken, json } from "@/lib/api";
import { ESTADO_N, ETAPAS, TIPO_N, esVideo } from "@/lib/etapas";
import { actual, estadoEtapa, publicadas, redesDe } from "@/lib/estado";
import { piezasConEventos } from "@/lib/sesion";
import { notificar } from "@/lib/registrar";
import { pausadasDe } from "@/lib/espacios-datos";

/** Busca un espacio por id o por slug; sin valor, el primero (Ciencia 3D). */
async function resolverEspacio(v?: string | number | null) {
  if (v == null || v === "") return db.espacio.findFirst({ orderBy: { id: "asc" } });
  return db.espacio.findFirst({ where: typeof v === "number" || /^\d+$/.test(String(v)) ? { id: Number(v) } : { slug: String(v) } });
}

/** Lista de piezas con su estado actual (para que Claude sepa qué sigue). ?espacio=slug|id filtra por espacio. */
export async function GET(req: Request) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const filtro = new URL(req.url).searchParams.get("espacio");
  const esp = filtro ? await resolverEspacio(filtro) : null;
  if (filtro && !esp) return json({ error: "El espacio no existe." }, 404);
  const [ps, espacios] = await Promise.all([piezasConEventos(esp?.id), db.espacio.findMany()]);
  const E = new Map(espacios.map((e) => [e.id, { id: e.id, slug: e.slug, nombre: e.nombre }]));
  return json(ps.map((p) => {
    const cur = actual(p);
    return {
      id: p.id, titulo: p.titulo, tipo: p.tipo, tipoNombre: TIPO_N[p.tipo], fechaPublicacion: p.fechaPublicacion.toISOString().slice(0, 10),
      espacio: E.get(p.espacioId) ?? null, redes: redesDe(p), publicadas: Object.keys(publicadas(p)), carpetaDrive: p.carpetaDrive,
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
  espacio: z.union([z.number().int(), z.string()]).optional(), // id o slug; sin valor, Ciencia 3D
});

const Lote = z.object({ piezas: z.array(Nueva.extend({ nota: z.string().optional() })).min(1).max(62) });

/**
 * Claude propone piezas: una (el cuerpo es la pieza) o un lote ({ "piezas": [...] }, por ejemplo el calendario del mes).
 * Cada pieza entra con la etapa «Idea» En revisión y un socio la aprueba antes de que empiece el guion.
 * Un lote manda un solo WhatsApp con el enlace a «Por aprobar».
 */
export async function POST(req: Request) {
  const bot = await botDesdeToken(req);
  if (!bot) return json({ error: "Token no válido." }, 401);
  const cuerpo = await req.json().catch(() => null);
  const esLote = !!cuerpo && typeof cuerpo === "object" && "piezas" in cuerpo;
  const b = esLote ? Lote.safeParse(cuerpo) : Nueva.extend({ nota: z.string().optional() }).safeParse(cuerpo);
  if (!b.success) return json({ error: b.error.issues[0].message }, 400);
  const lista = esLote ? (b.data as z.infer<typeof Lote>).piezas : [b.data as z.infer<typeof Lote>["piezas"][number]];

  const creadas: { id: number; eventoId: number }[] = [];
  const cacheEsp = new Map<string, { id: number; pausadas: string[] } | null>();
  for (const { nota, espacio, ...d } of lista) {
    const k = String(espacio ?? "");
    if (!cacheEsp.has(k)) { const e = await resolverEspacio(espacio); cacheEsp.set(k, e ? { id: e.id, pausadas: Object.keys(pausadasDe(e)) } : null); }
    const esp = cacheEsp.get(k);
    if (!esp) return json({ error: `El espacio «${k}» no existe.`, creadas: creadas.map((c) => c.id) }, 400);
    const espacioId = esp.id;
    // Sin las redes en pausa del espacio (por ejemplo, una cuenta inhabilitada).
    const redes = (esVideo(d.tipo) ? d.redes : d.redes.filter((r) => r !== "YOUTUBE")).filter((r) => !esp.pausadas.includes(r));
    if (!redes.length) return json({ error: "Todas las redes de la pieza están en pausa en ese espacio.", creadas: creadas.map((c) => c.id) }, 400);
    const p = await db.pieza.create({
      data: { ...d, redes, espacioId, fechaPublicacion: new Date(d.fechaPublicacion + "T00:00:00Z"), creadoPorId: bot.id },
    });
    const ev = await db.evento.create({
      data: { piezaId: p.id, etapa: "idea", usuarioId: bot.id, estadoAnterior: "PENDIENTE", estadoNuevo: "EN_REVISION",
        nota: nota?.trim() || "Idea propuesta por Claude", origen: "API", ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? null },
    });
    creadas.push({ id: p.id, eventoId: ev.id });
  }

  const primera = await db.pieza.findUnique({ where: { id: creadas[0].id }, include: { eventos: { include: { usuario: true } } } });
  const n = creadas.length;
  const avisos = await notificar(primera!, creadas[0].eventoId, n > 1
    ? { linea: `Claude propuso ${n} ideas nuevas para aprobar.`, ruta: "/aprobar" }
    : { linea: `Claude propuso una idea: ${primera!.titulo}`, ruta: `/pieza/${primera!.id}` });
  return json({ ids: creadas.map((c) => c.id), id: creadas[0].id, avisos }, 201);
}
