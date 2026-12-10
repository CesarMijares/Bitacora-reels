import type { Estado, Red, TipoPieza } from "@prisma/client";

/**
 * Crónicas del Tiempo — etapas siguiendo la skill Animated Explainer Video.
 * Reestructuración 2026-12-10: ya no Video 3D / Video ATOM, el bot es Muse (no Claude),
 * único socio aprobador: James. WhatsApp solo para James.
 * Sin Vercel Blob: videos en local, guiones en Google Drive.
 * Publicación: largos y Shorts por YouTube Studio desde el archivo local;
 * en Bitácora la etapa «publica» solo registra el enlace, quién publicó y la fecha/hora real.
 */

/** Quién responde por una etapa. BOT = Muse por API; SOCIOS = James (único aprobador). */
export type Grupo = "BOT" | "SOCIOS";
/** aprueba: la etapa termina cuando James aprueba lo que Muse mandó a revisión (Muse no puede marcarla Lista). */
export type EtapaDef = { k: string; n: string; grupo: Grupo; aprueba?: boolean };

/** Primera etapa de todas las piezas: James aprueba la idea antes de que Muse escriba nada. */
const IDEA: EtapaDef = { k: "idea", n: "Idea", grupo: "SOCIOS" };

/**
 * Episodios largos y Shorts siguen la skill Animated Explainer Video: guion, narración clip por clip,
 * imagen fija → video, montaje + calidad, video final. Muse registra cada entrega En revisión y James la aprueba.
 * Imagen y carrusel: Muse escribe el texto / guion de láminas, diseña, y James revisa.
 */
export const ETAPAS: Record<TipoPieza, EtapaDef[]> = {
  EPISODIO_LARGO: [
    IDEA,
    { k: "guion", n: "Guion", grupo: "BOT", aprueba: true },
    { k: "narracion", n: "Narración", grupo: "BOT", aprueba: true },
    { k: "video", n: "Imagen + Video", grupo: "BOT", aprueba: true },
    { k: "montaje", n: "Montaje + Calidad", grupo: "BOT", aprueba: true },
    { k: "final", n: "Video final", grupo: "BOT", aprueba: true },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  SHORT_YT: [
    IDEA,
    { k: "guion", n: "Guion corto", grupo: "BOT", aprueba: true },
    { k: "narracion", n: "Narración", grupo: "BOT", aprueba: true },
    { k: "video", n: "Video", grupo: "BOT", aprueba: true },
    { k: "final", n: "Video final", grupo: "BOT", aprueba: true },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  IMAGEN: [
    IDEA,
    { k: "texto", n: "Texto", grupo: "BOT", aprueba: true },
    { k: "diseno", n: "Diseño", grupo: "BOT", aprueba: true },
    { k: "revision", n: "Revisión", grupo: "SOCIOS" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  CARRUSEL: [
    IDEA,
    { k: "texto", n: "Guion de láminas", grupo: "BOT", aprueba: true },
    { k: "diseno", n: "Diseño de láminas", grupo: "BOT", aprueba: true },
    { k: "revision", n: "Revisión", grupo: "SOCIOS" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
};

/** Etapas que el bot (Muse) puede registrar por API. Nunca aprueba: deja EN_REVISION y James aprueba en la web. */
export const BOT_PUEDE = ["guion", "narracion", "video", "montaje", "final", "texto", "diseno"];

/** Etapas cuyo entregable «Listo» es un guion en Google Drive (las demás son archivo local). */
export const ETAPAS_DRIVE = ["guion", "texto"];

/** Enlaces válidos como entregable: Google Drive/Docs o un archivo subido al almacenamiento de la app (Vercel Blob, legado). */
export const esEntregable = (url: string) =>
  /^https:\/\/(drive|docs)\.google\.com\//.test(url) || /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//.test(url);
export const esVideoSubido = (url: string) => /\.blob\.vercel-storage\.com\/.+\.mp4$/i.test(url);
export const esAudioSubido = (url: string) => /\.blob\.vercel-storage\.com\/.+\.mp3$/i.test(url);

/** Etapas que se aprueban sin enlace de Drive (no tienen un archivo entregable). */
export const SIN_ENLACE = ["idea"];

export const TIPO_N: Record<TipoPieza, string> = {
  EPISODIO_LARGO: "Episodio largo",
  SHORT_YT: "Short",
  IMAGEN: "Imagen",
  CARRUSEL: "Carrusel",
};
export const esVideo = (t: TipoPieza) => t === "EPISODIO_LARGO" || t === "SHORT_YT";
/** Etapa cuya aprobación deja la pieza lista para la publicación (los tipos que no están aquí no salen solos). */
export const ETAPA_FINAL: Partial<Record<TipoPieza, string>> = { EPISODIO_LARGO: "final", SHORT_YT: "final", IMAGEN: "diseno", CARRUSEL: "diseno" };
export const TIPOS_AUTO = Object.keys(ETAPA_FINAL) as TipoPieza[];

export const ESTADO_N: Record<Estado, string> = {
  PENDIENTE: "Pendiente",
  EN_CURSO: "En curso",
  EN_REVISION: "En revisión",
  LISTO: "Listo",
  RECHAZADO: "Rechazado",
};

export const REDES: { k: Red; n: string; c: string; soloVideo?: boolean }[] = [
  { k: "INSTAGRAM", n: "Instagram", c: "IG" },
  { k: "TIKTOK", n: "TikTok", c: "TT" },
  { k: "YOUTUBE", n: "YouTube", c: "YT", soloVideo: true },
  { k: "FACEBOOK", n: "Facebook", c: "FB" },
  { k: "LINKEDIN", n: "LinkedIn", c: "IN" },
];
export const redN = (r: Red) => REDES.find((x) => x.k === r)!.n;

export const FORMATOS = ["Miniserie", "Episodio largo", "Short", "Dato curioso", "Mito", "Escala", "Cliente"];
