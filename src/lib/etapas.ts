import type { Estado, Red, TipoPieza } from "@prisma/client";

/** Quién responde por una etapa. EDITORES = socios con área "Edición"; ATOM = dueño de la licencia de ATOM. */
export type Grupo = "BOT" | "EDITORES" | "SOCIOS" | "ATOM";
export type EtapaDef = { k: string; n: string; grupo: Grupo };

export const ETAPAS: Record<TipoPieza, EtapaDef[]> = {
  VIDEO_3D: [
    { k: "guion", n: "Guion", grupo: "BOT" },
    { k: "video", n: "Video sin voz", grupo: "BOT" },
    { k: "voz", n: "Voz", grupo: "EDITORES" },
    { k: "edicion", n: "Edición", grupo: "EDITORES" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  VIDEO_ATOM: [
    { k: "atom", n: "Video ATOM", grupo: "ATOM" },
    { k: "revision", n: "Revisión", grupo: "EDITORES" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  IMAGEN: [
    { k: "texto", n: "Texto", grupo: "BOT" },
    { k: "diseno", n: "Diseño", grupo: "BOT" },
    { k: "revision", n: "Revisión", grupo: "EDITORES" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  CARRUSEL: [
    { k: "texto", n: "Guion de láminas", grupo: "BOT" },
    { k: "diseno", n: "Diseño de láminas", grupo: "BOT" },
    { k: "revision", n: "Revisión", grupo: "EDITORES" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
};

/** Etapas que el bot (Claude) puede registrar por API. */
export const BOT_PUEDE = ["guion", "video", "texto", "diseno"];

export const TIPO_N: Record<TipoPieza, string> = {
  VIDEO_3D: "Video 3D",
  VIDEO_ATOM: "Video ATOM",
  IMAGEN: "Imagen",
  CARRUSEL: "Carrusel",
};
export const esVideo = (t: TipoPieza) => t === "VIDEO_3D" || t === "VIDEO_ATOM";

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
