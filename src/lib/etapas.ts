import type { Estado, Red, TipoPieza } from "@prisma/client";

/** Quién responde por una etapa. EDITORES = socios con área "Edición"; ATOM = dueño de la licencia de ATOM. */
export type Grupo = "BOT" | "EDITORES" | "SOCIOS" | "ATOM";
/** aprueba: la etapa termina cuando un socio aprueba lo que se mandó a revisión (Claude no puede marcarla Lista). */
export type EtapaDef = { k: string; n: string; grupo: Grupo; aprueba?: boolean };

/** Primera etapa de todas las piezas: un socio aprueba la idea antes de que Claude escriba nada. */
const IDEA: EtapaDef = { k: "idea", n: "Idea", grupo: "SOCIOS" };

/**
 * Imagen y carrusel siguen el mismo camino que el video, con láminas: Claude escribe el guion de láminas
 * (`laminas.json`), el motor saca el arte final (un PNG por lámina) y un socio aprueba cada entrega.
 */
export const ETAPAS: Record<TipoPieza, EtapaDef[]> = {
  // Línea automática: Claude escribe, ElevenLabs pone la voz por API, el motor arma el video final
  // (voz, música y subtítulos) y un socio lo aprueba. Si un editor prefiere editarlo, toma «Video final» (En curso).
  VIDEO_3D: [
    IDEA,
    { k: "guion", n: "Guion", grupo: "BOT", aprueba: true },
    { k: "voz", n: "Voz", grupo: "BOT" },
    { k: "video", n: "Video final", grupo: "BOT", aprueba: true },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  VIDEO_ATOM: [
    IDEA,
    { k: "atom", n: "Video ATOM", grupo: "ATOM" },
    { k: "revision", n: "Revisión", grupo: "EDITORES" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  IMAGEN: [
    IDEA,
    { k: "guion", n: "Textos", grupo: "BOT", aprueba: true },
    { k: "arte", n: "Arte final", grupo: "BOT", aprueba: true },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  CARRUSEL: [
    IDEA,
    { k: "guion", n: "Guion de láminas", grupo: "BOT", aprueba: true },
    { k: "arte", n: "Arte final", grupo: "BOT", aprueba: true },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
};

/** Etapas que el bot (Claude) puede registrar por API. Las que llevan aprobación solo las deja En curso o En revisión. */
export const BOT_PUEDE = ["idea", "guion", "voz", "video", "arte"];

/** Enlaces válidos como entregable: Google Drive/Docs o un archivo subido al almacenamiento de la app (Vercel Blob). */
export const esEntregable = (url: string) =>
  /^https:\/\/(drive|docs)\.google\.com\//.test(url) || /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//.test(url);
export const esVideoSubido = (url: string) => /\.blob\.vercel-storage\.com\/.+\.mp4$/i.test(url);
export const esAudioSubido = (url: string) => /\.blob\.vercel-storage\.com\/.+\.mp3$/i.test(url);

/** Etapas que se aprueban sin enlace de Drive (no tienen un archivo entregable). */
export const SIN_ENLACE = ["idea"];

export const TIPO_N: Record<TipoPieza, string> = {
  VIDEO_3D: "Video 3D",
  VIDEO_ATOM: "Video ATOM",
  IMAGEN: "Imagen",
  CARRUSEL: "Carrusel",
};
export const esVideo = (t: TipoPieza) => t === "VIDEO_3D" || t === "VIDEO_ATOM";
/** Etapa cuya aprobación deja la pieza lista para la publicación automática (los tipos que no están aquí no salen solos). */
export const ETAPA_FINAL: Partial<Record<TipoPieza, string>> = { VIDEO_3D: "video", IMAGEN: "arte", CARRUSEL: "arte" };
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
  { k: "YOUTUBE", n: "YouTube Shorts", c: "YT", soloVideo: true },
  { k: "FACEBOOK", n: "Facebook", c: "FB" },
  { k: "LINKEDIN", n: "LinkedIn", c: "IN" },
];
export const redN = (r: Red) => REDES.find((x) => x.k === r)!.n;

export const FORMATOS = ["Dato curioso", "Mito", "Escala", "Miniserie", "Cliente"];
