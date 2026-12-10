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
export type EtapaDef = { k: string; n: string; grupo: Grupo };

export const ETAPAS: Record<TipoPieza, EtapaDef[]> = {
  EPISODIO_LARGO: [
    { k: "idea", n: "Idea", grupo: "SOCIOS" },
    { k: "guion", n: "Guion", grupo: "BOT" },
    { k: "narracion", n: "Narración", grupo: "BOT" },
    { k: "video", n: "Imagen + Video", grupo: "BOT" },
    { k: "montaje", n: "Montaje + Calidad", grupo: "BOT" },
    { k: "final", n: "Video final", grupo: "BOT" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  SHORT_YT: [
    { k: "idea", n: "Idea", grupo: "SOCIOS" },
    { k: "guion", n: "Guion corto", grupo: "BOT" },
    { k: "narracion", n: "Narración", grupo: "BOT" },
    { k: "video", n: "Video", grupo: "BOT" },
    { k: "final", n: "Video final", grupo: "BOT" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  IMAGEN: [
    { k: "texto", n: "Texto", grupo: "BOT" },
    { k: "diseno", n: "Diseño", grupo: "BOT" },
    { k: "revision", n: "Revisión", grupo: "SOCIOS" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
  CARRUSEL: [
    { k: "texto", n: "Guion de láminas", grupo: "BOT" },
    { k: "diseno", n: "Diseño de láminas", grupo: "BOT" },
    { k: "revision", n: "Revisión", grupo: "SOCIOS" },
    { k: "publica", n: "Publicación", grupo: "SOCIOS" },
  ],
};

/** Etapas que el bot (Muse) puede registrar por API. Nunca aprueba: deja EN_REVISION y James aprueba en la web. */
export const BOT_PUEDE = ["guion", "narracion", "video", "montaje", "final", "texto", "diseno"];

/** Etapas cuyo entregable «Listo» es un guion en Google Drive (las demás son archivo local). */
export const ETAPAS_DRIVE = ["guion", "texto"];

export const TIPO_N: Record<TipoPieza, string> = {
  EPISODIO_LARGO: "Episodio largo",
  SHORT_YT: "Short",
  IMAGEN: "Imagen",
  CARRUSEL: "Carrusel",
};
export const esVideo = (t: TipoPieza) => t === "EPISODIO_LARGO" || t === "SHORT_YT";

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
