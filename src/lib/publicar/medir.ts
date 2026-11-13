/**
 * Medición de las publicaciones: a las 24 h y a las 72 h de salir, guarda sus métricas en `Metrica`.
 * La llama `/api/publicar` al final de cada llamada, así no hace falta otra tarea programada.
 *  - Instagram: insights de la publicación. - Facebook: insights del reel o video de la página.
 *  - YouTube: `videos.list` (statistics). - TikTok: solo cuando la cuenta tenga el scope `video.list` (app aprobada).
 */
import type { Red } from "@prisma/client";
import { db } from "@/lib/db";
import { esVideo } from "@/lib/etapas";
import { cuandoPub, publicadas } from "@/lib/estado";
import { pageIdDe } from "@/lib/espacios";
import { horaLocal, zonaDe } from "@/lib/horarios";
import { CORTES, VENTANA_H, cortesPendientes } from "@/lib/rendimiento";
import { cuentasMeta, fbMetricas, igMediaPorEnlace, igMetricas, type CuentasMeta, type Numeros } from "./meta";
import { ttVideoStats } from "./tiktok";
import { ytVideoStats } from "./youtube";

const MEDIBLES: Red[] = ["INSTAGRAM", "FACEBOOK", "YOUTUBE", "TIKTOK"];
export type Medicion = { pieza: number; red: Red; corte: number; vistas: number | null } | { pieza: number; red: Red; corte: number; error: string };

/** Mide lo que cumple 24 h o 72 h y no tiene métrica todavía, mientras quede tiempo (`hasta`, en ms de época). */
export async function medirPendientes(hasta: number, ahora = new Date()): Promise<Medicion[]> {
  const hechas: Medicion[] = [];
  const desde = new Date(+ahora - (Math.max(...CORTES) + VENTANA_H + 24) * 36e5);
  const filas = await db.publicacionRed.findMany({
    where: { estado: "PUBLICADO", externoId: { not: null }, red: { in: MEDIBLES }, createdAt: { gte: desde }, pieza: { publicarEn: { not: null } } },
    include: { pieza: { include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, espacio: true, metricas: { select: { red: true, corte: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  const metas = new Map<string, CuentasMeta | null>();
  const meta = async (pageId: string | null) => {
    if (!pageId) return null;
    if (!metas.has(pageId)) metas.set(pageId, await cuentasMeta(pageId).catch(() => null));
    return metas.get(pageId)!;
  };

  for (const f of filas) {
    const p = f.pieza, ev = publicadas(p)[f.red];
    if (!ev || !p.publicarEn) continue;
    const publicadoEn = cuandoPub(ev);
    for (const corte of cortesPendientes(publicadoEn, p.metricas.filter((m) => m.red === f.red).map((m) => m.corte), ahora)) {
      if (Date.now() > hasta) return hechas;
      try {
        let n: Numeros | null = null;
        if (f.red === "YOUTUBE") n = await ytVideoStats(p.espacioId, f.externoId!);
        else if (f.red === "TIKTOK") {
          const id = /\/video\/(\d+)/.exec(f.enlace ?? "")?.[1];
          n = id ? await ttVideoStats(p.espacioId, id) : null;
        } else {
          const c = await meta(pageIdDe(p.espacio));
          if (!c) continue;
          if (f.red === "FACEBOOK") n = esVideo(p.tipo) ? await fbMetricas(c, f.externoId!) : null; // las fotos de la página no tienen estos insights
          else {
            n = await igMetricas(c, f.externoId!).catch(async (e) => {
              // Publicaciones anteriores: `externoId` era el contenedor. Se busca la publicación por su enlace y se corrige.
              const id = f.enlace ? await igMediaPorEnlace(c, f.enlace).catch(() => null) : null;
              if (!id || id === f.externoId) throw e;
              await db.publicacionRed.update({ where: { id: f.id }, data: { externoId: id } });
              return igMetricas(c, id);
            });
          }
        }
        if (!n) continue; // esta red todavía no se mide (TikTok sin `video.list`, fotos de Facebook)
        await db.metrica.create({
          data: {
            piezaId: p.id, red: f.red, corte, horario: horaLocal(p.publicarEn, zonaDe(p.espacio)), publicadoEn, horas: Math.round(((+ahora - +publicadoEn) / 36e5) * 10) / 10,
            vistas: n.vistas ?? null, alcance: n.alcance ?? null, meGusta: n.meGusta ?? null, comentarios: n.comentarios ?? null, compartidos: n.compartidos ?? null, guardados: n.guardados ?? null,
          },
        });
        hechas.push({ pieza: p.id, red: f.red, corte, vistas: n.vistas ?? null });
      } catch (e) {
        // Se vuelve a intentar en la siguiente llamada, hasta que pase la ventana del corte.
        hechas.push({ pieza: p.id, red: f.red, corte, error: (e as Error).message?.slice(0, 200) ?? String(e) });
      }
    }
  }
  return hechas;
}
