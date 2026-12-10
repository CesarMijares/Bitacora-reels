import type { TipoPieza } from "@prisma/client";
import { ETAPAS } from "./etapas";
import { estadoEtapa, type PiezaMin } from "./estado";

/**
 * Cola del trabajador de render (la laptop de un socio) y de la voz automática.
 * Funciones puras: leen la bitácora de la pieza y dicen qué le falta. Sin base de datos, para poder probarlas.
 */

/** Solo se aceptan archivos guardados en nuestro Vercel Blob (nada de URLs arbitrarias desde una nota). */
export const esUrlBlob = (u: string) => /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/\S+$/i.test(u);

type Ev = PiezaMin["eventos"][number] & { nota?: string | null };
type P = PiezaMin<Ev> & { id: number; tipo: string };

const url = (nota: string, clave: string) => {
  const m = nota.match(new RegExp(`(?:^|[\\s·(])${clave}=(https://\\S+?)(?=[\\s,;·)]|$)`));
  return m && esUrlBlob(m[1]) ? m[1] : undefined;
};

/** guion.json y texto_elevenlabs.txt del último guion enviado (la nota «Archivos: guion=<url> texto=<url>»). */
export function archivosGuion(p: P): { guion?: string; texto?: string } {
  for (const e of [...p.eventos].sort((a, b) => +b.createdAt - +a.createdAt)) {
    if (e.etapa !== "guion" || !e.nota) continue;
    const texto = url(e.nota, "texto");
    if (texto) return { guion: url(e.nota, "guion"), texto };
  }
  return {};
}

/** Audio y alineación de la última voz Lista. El audio es el enlace del evento; la alineación va en la nota. */
export function archivosVoz(p: P): { audio?: string; alineacion?: string } {
  const e = [...p.eventos].sort((a, b) => +b.createdAt - +a.createdAt).find((x) => x.etapa === "voz" && x.estadoNuevo === "LISTO");
  if (!e) return {};
  const audio = e.enlace && esUrlBlob(e.enlace) ? e.enlace : undefined;
  return { audio, alineacion: e.nota ? url(e.nota, "alineacion") : undefined };
}

export type QueFalta = "voz" | "render" | "nada";

/**
 * Qué le toca a una pieza con etapa «voz» (legado Reels 3D: voz de ElevenLabs + render en la laptop):
 * - «voz»: guion aprobado y la voz todavía no está Lista.
 * - «render»: voz Lista y el video final Pendiente (o Rechazado con una escena nueva subida después del rechazo).
 * - «nada»: todo lo demás (video En revisión, tomado por un editor, guion sin aprobar…).
 * En Crónicas ningún tipo tiene etapa «voz» (la narración la genera Muse), así que siempre devuelve «nada».
 */
export function queFalta(p: P, escenaEn?: Date | null): QueFalta {
  if (!ETAPAS[p.tipo as TipoPieza]?.some((e) => e.k === "voz")) return "nada";
  if (estadoEtapa(p, "guion").s !== "LISTO") return "nada";
  if (estadoEtapa(p, "voz").s !== "LISTO") return "voz";
  const v = estadoEtapa(p, "video");
  if (v.s === "PENDIENTE") return "render";
  // Un rechazo pide corregir: el trabajador solo lo vuelve a renderizar si Muse subió una escena después.
  if (v.s === "RECHAZADO" && escenaEn && v.last && +escenaEn > +v.last.createdAt) return "render";
  return "nada";
}

/** Un render tomado se considera abandonado pasadas 3 horas (la laptop se apagó a mitad de camino). */
export const RENDER_VENCE_MS = 3 * 60 * 60 * 1000;
/** Una voz pedida y sin respuesta se puede volver a pedir pasados 10 minutos. */
export const VOZ_VENCE_MS = 10 * 60 * 1000;

export const estaTomado = (tomado: Date | null | undefined, ahora = new Date(), vence = RENDER_VENCE_MS) =>
  !!tomado && +ahora - +tomado < vence;
