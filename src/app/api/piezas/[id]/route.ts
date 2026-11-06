import { botDesdeToken, json } from "@/lib/api";
import { db } from "@/lib/db";
import { ESTADO_N, ETAPAS, TIPO_N } from "@/lib/etapas";
import { actual, estadoEtapa, redesDe } from "@/lib/estado";

/**
 * Ficha completa de una pieza para Claude: etapas, bitácora con notas y enlaces (por ejemplo, el motivo de un
 * rechazo o los archivos del guion aprobado) y el último enlace de cada etapa.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await botDesdeToken(req))) return json({ error: "Token no válido." }, 401);
  const id = Number((await params).id);
  const p = await db.pieza.findUnique({ where: { id }, include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } } } });
  if (!p) return json({ error: "La pieza no existe." }, 404);
  const cur = actual(p);
  return json({
    id: p.id, titulo: p.titulo, tipo: p.tipo, tipoNombre: TIPO_N[p.tipo], fechaPublicacion: p.fechaPublicacion.toISOString().slice(0, 10),
    formato: p.formato, duracionSeg: p.duracionSeg, laminas: p.laminas, serie: p.serie, parte: p.parte, carpetaDrive: p.carpetaDrive, redes: redesDe(p),
    etapaActual: cur ? { clave: cur.et.k, nombre: cur.et.n, estado: cur.s, estadoNombre: ESTADO_N[cur.s] } : null,
    etapas: ETAPAS[p.tipo].map((e) => {
      const ultimoEnlace = [...p.eventos].reverse().find((x) => x.etapa === e.k && x.enlace)?.enlace ?? null;
      return { clave: e.k, nombre: e.n, estado: estadoEtapa(p, e.k).s, aprueba: !!e.aprueba, ultimoEnlace };
    }),
    eventos: p.eventos.map((e) => ({
      etapa: e.etapa, red: e.red, de: e.estadoAnterior, a: e.estadoNuevo, nota: e.nota, enlace: e.enlace,
      por: e.usuario.name, rol: e.usuario.rol, origen: e.origen, fecha: e.createdAt.toISOString(),
    })),
  });
}
