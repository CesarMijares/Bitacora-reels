/**
 * Publicación automática. Cada llamada avanza un paso por pieza y red (la tarea programada la llama varias veces
 * seguidas desde 15 minutos antes de cada horario):
 *  - Instagram: crea el contenedor → espera a que Meta procese el video → publica.
 *  - Facebook: sube el Reel por URL y lo publica → espera a que quede listo.
 *  - YouTube: sube el Short público.
 *  - TikTok y LinkedIn: no se publican por API; la pieza queda «lista para subir a mano» y se avisa por WhatsApp.
 * Solo piezas Video 3D con el «Video final» aprobado y cuya hora de publicación (`publicarEn`) ya llegó.
 * Una pieza aprobada sin hora recibe primero el siguiente hueco libre de su espacio.
 */
import type { PublicacionRed, Red } from "@prisma/client";
import { db } from "@/lib/db";
import { esVideoSubido, redN } from "@/lib/etapas";
import { publicadas, redesDe, type PiezaE } from "@/lib/estado";
import { diaLocal, horaLocal, zonaDe } from "@/lib/horarios";
import { asignarHuecosPendientes, programable } from "@/lib/programar";
import { registrarPublicacionAuto } from "@/lib/registrar";
import { hashtagsDe, pageIdDe } from "@/lib/espacios";
import { cuentasMeta, fbEstado, fbPublicar, igCrear, igEstado, igPublicar, type CuentasMeta } from "./meta";
import { ytConectado, ytSubir } from "./youtube";

const MANUALES: Red[] = ["TIKTOK", "LINKEDIN"];
const MAX_INTENTOS = 3;
const ESPERA_MAX_MS = 60 * 60e3; // si Meta no termina de procesar en una hora, se marca error

type Textos = Partial<Record<Red, string>> & { YOUTUBE?: string | { titulo?: string; descripcion?: string } };
export type Paso = { pieza: number; titulo: string; red: Red; estado: string; detalle?: string };
/** Publicación programada: `hora` y `dia` en la zona horaria del espacio; `publicarEn` es el mismo instante en UTC. */
export type Programada = { id: number; titulo: string; hora: string; dia: string; publicarEn: string; zonaHoraria: string; espacio: string };
/** Ventana de «esperando»: lo que sale en los próximos 75 minutos. */
const ESPERA_MIN = 75;

const HASHTAGS = "#ciencia #datoscuriosos #curiosidades #reels";

export function textoPara(p: { titulo: string; textos: unknown }, red: Red, hashtags = HASHTAGS) {
  const t = (p.textos ?? {}) as Textos;
  if (red === "YOUTUBE") {
    const y: { titulo?: string; descripcion?: string } =
      typeof t.YOUTUBE === "object" && t.YOUTUBE ? t.YOUTUBE : { descripcion: typeof t.YOUTUBE === "string" ? t.YOUTUBE : undefined };
    const titulo = (y.titulo || p.titulo).slice(0, 95);
    const desc = y.descripcion || `${p.titulo}\n\n${hashtags}`;
    return { titulo, descripcion: /#shorts/i.test(desc) ? desc : `${desc}\n\n#Shorts` };
  }
  const txt = typeof t[red] === "string" && t[red] ? String(t[red]) : `${p.titulo}\n\n${hashtags}`;
  return { titulo: p.titulo, descripcion: txt };
}

/** URL del video final aprobado y de la portada (de la nota «Portada: …» de la entrega). */
function archivos(p: PiezaE) {
  const ev = [...p.eventos].reverse().find((e) => e.etapa === "video" && e.enlace && esVideoSubido(e.enlace));
  if (!ev) return null;
  const portada = [...p.eventos].reverse().map((e) => /Portada: (https:\/\/\S+\.jpg)/.exec(e.nota ?? "")?.[1]).find(Boolean) ?? null;
  return { video: ev.enlace!, portada };
}

/** Piezas aprobadas, con el video subido y redes por publicar, ordenadas por su hora (las que no tienen hora, al final). */
export async function piezasProgramadas(espacioId?: number) {
  const ps = await db.pieza.findMany({
    where: { tipo: "VIDEO_3D", ...(espacioId ? { espacioId } : {}) },
    include: { eventos: { include: { usuario: true }, orderBy: { createdAt: "asc" } }, publicaciones: true, espacio: true },
    orderBy: [{ fechaPublicacion: "asc" }, { id: "asc" }],
  });
  return ps.filter((p) => programable(p) && archivos(p)).sort((a, b) => (a.publicarEn ? +a.publicarEn : Infinity) - (b.publicarEn ? +b.publicarEn : Infinity));
}

/** Las que ya toca publicar: su hora es menor o igual que ahora. */
export async function piezasParaPublicar(espacioId?: number, ahora = new Date()) {
  return (await piezasProgramadas(espacioId)).filter((p) => p.publicarEn && +p.publicarEn <= +ahora);
}

/** Reserva el trabajo de una red: crea la fila (o reabre un error con intentos disponibles). Devuelve false si otro proceso la tiene. */
async function tomar(piezaId: number, red: Red, fila?: PublicacionRed) {
  if (!fila) {
    try { await db.publicacionRed.create({ data: { piezaId, red, estado: "PROCESANDO" } }); return true; } catch { return false; }
  }
  const r = await db.publicacionRed.updateMany({
    where: { id: fila.id, estado: "ERROR", intentos: { lt: MAX_INTENTOS } },
    data: { estado: "PROCESANDO", intentos: { increment: 1 }, error: null, externoId: null },
  });
  return r.count === 1;
}

async function fallo(piezaId: number, red: Red, e: unknown) {
  const msg = (e as Error).message?.slice(0, 900) ?? String(e);
  await db.publicacionRed.update({ where: { piezaId_red: { piezaId, red } }, data: { estado: "ERROR", error: msg } });
  return msg;
}

export async function avanzarPublicaciones(limiteMs = 45e3): Promise<{ pasos: Paso[]; pendientes: number; esperando: Programada[]; proximas: Programada[] }> {
  const t0 = Date.now();
  const pasos: Paso[] = [];
  const metas = new Map<string, CuentasMeta | string>(); // página → cuentas, o el error al leerlas
  const yts = new Map<number, boolean>(); // espacio → canal de YouTube conectado

  // Una pieza aprobada sin hora recibe primero su hueco (queda al menos 15 minutos en el futuro: no sale en esta llamada).
  await asignarHuecosPendientes().catch(() => 0);
  const ahora = new Date();
  const programadas = await piezasProgramadas();

  for (const p of programadas.filter((x) => x.publicarEn && +x.publicarEn <= +ahora)) {
    const { video, portada } = archivos(p)!;
    const tags = hashtagsDe(p.espacio), pageId = pageIdDe(p.espacio);
    if (!yts.has(p.espacioId)) yts.set(p.espacioId, !!(await ytConectado(p.espacioId)));
    const P = publicadas(p);
    for (const red of redesDe(p)) {
      if (P[red] || Date.now() - t0 > limiteMs) continue;
      const fila = p.publicaciones.find((x) => x.red === red);
      const anotar = (estado: string, detalle?: string) => pasos.push({ pieza: p.id, titulo: p.titulo, red, estado, detalle });
      const texto = textoPara(p, red, tags);
      try {
        // TikTok y LinkedIn: a mano
        if (MANUALES.includes(red)) {
          if (!fila) {
            await db.publicacionRed.create({ data: { piezaId: p.id, red, estado: "MANUAL" } });
            await registrarPublicacionAuto(p.id, red, { manual: true, enlace: video, nota: `Sube el video a ${redN(red)} con el texto de la ficha y registra el enlace.` });
            anotar("MANUAL", "aviso enviado");
          }
          continue;
        }

        if (red === "YOUTUBE") {
          if (!yts.get(p.espacioId)) { anotar("SIN_CONEXION", `YouTube no está conectado en «${p.espacio.nombre}»`); continue; }
          if (fila && fila.estado !== "ERROR") continue;
          if (!(await tomar(p.id, red, fila))) continue;
          const r = await ytSubir(p.espacioId, video, texto.titulo, texto.descripcion).catch(async (e) => { throw new Error(await fallo(p.id, red, e)); });
          await db.publicacionRed.update({ where: { piezaId_red: { piezaId: p.id, red } }, data: { estado: "PUBLICADO", externoId: r.id, enlace: r.enlace } });
          await registrarPublicacionAuto(p.id, red, { enlace: r.enlace, nota: "Publicado automáticamente por la Bitácora." });
          anotar("PUBLICADO", r.enlace);
          continue;
        }

        // Instagram y Facebook
        if (!pageId) { anotar("SIN_CONEXION", `«${p.espacio.nombre}» no tiene página de Facebook`); continue; }
        if (!metas.has(pageId)) metas.set(pageId, await cuentasMeta(pageId).catch((e) => (e as Error).message));
        const meta = metas.get(pageId)!;
        if (typeof meta === "string") { anotar("SIN_CONEXION", meta); continue; }

        if (!fila || fila.estado === "ERROR") {
          if (!(await tomar(p.id, red, fila))) continue;
          try {
            const id = red === "INSTAGRAM" ? await igCrear(meta, video, texto.descripcion, portada) : await fbPublicar(meta, video, texto.descripcion);
            await db.publicacionRed.update({ where: { piezaId_red: { piezaId: p.id, red } }, data: { externoId: id } });
            anotar("PROCESANDO", red === "INSTAGRAM" ? "contenedor creado" : "Reel subido");
          } catch (e) { anotar("ERROR", await fallo(p.id, red, e)); }
          continue;
        }

        if (fila.estado === "PROCESANDO" && fila.externoId) {
          if (Date.now() - +fila.updatedAt > ESPERA_MAX_MS) { anotar("ERROR", await fallo(p.id, red, new Error("Meta tardó más de una hora en procesar el video."))); continue; }
          if (red === "INSTAGRAM") {
            const st = await igEstado(meta, fila.externoId);
            if (st.codigo === "FINISHED") {
              const r = await igPublicar(meta, fila.externoId);
              await db.publicacionRed.update({ where: { id: fila.id }, data: { estado: "PUBLICADO", enlace: r.enlace } });
              await registrarPublicacionAuto(p.id, red, { enlace: r.enlace, nota: "Publicado automáticamente por la Bitácora." });
              anotar("PUBLICADO", r.enlace);
            } else if (st.codigo === "ERROR" || st.codigo === "EXPIRED") {
              anotar("ERROR", await fallo(p.id, red, new Error(`Instagram: ${st.codigo} ${st.detalle}`)));
            } else anotar("PROCESANDO", st.codigo || "en proceso");
          } else {
            const st = await fbEstado(meta, fila.externoId);
            if (st.error) anotar("ERROR", await fallo(p.id, red, new Error(st.error)));
            else if (st.listo) {
              await db.publicacionRed.update({ where: { id: fila.id }, data: { estado: "PUBLICADO", enlace: st.enlace } });
              await registrarPublicacionAuto(p.id, red, { enlace: st.enlace, nota: "Publicado automáticamente por la Bitácora." });
              anotar("PUBLICADO", st.enlace);
            } else anotar("PROCESANDO", "Facebook procesando");
          }
        }
      } catch (e) {
        anotar("ERROR", (e as Error).message);
      }
    }
  }
  const pendientes = await db.publicacionRed.count({ where: { estado: "PROCESANDO" } });
  const futuras = programadas.filter((p) => p.publicarEn && +p.publicarEn > +ahora);
  const ficha = (p: (typeof programadas)[number]): Programada => {
    const tz = zonaDe(p.espacio);
    return { id: p.id, titulo: p.titulo, hora: horaLocal(p.publicarEn!, tz), dia: diaLocal(p.publicarEn!, tz), publicarEn: p.publicarEn!.toISOString(), zonaHoraria: tz, espacio: p.espacio.nombre };
  };
  return {
    pasos, pendientes,
    esperando: futuras.filter((p) => +p.publicarEn! <= +ahora + ESPERA_MIN * 60e3).map(ficha),
    proximas: futuras.slice(0, 5).map(ficha),
  };
}
