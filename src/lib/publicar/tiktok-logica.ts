/**
 * TikTok · lógica pura (sin base de datos ni red): vigencia de tokens, límites de publicación,
 * validación de la ficha y troceo del archivo. La usan el servidor, el formulario de la ficha y las pruebas.
 */
import { z } from "zod";

// ---------- Tokens ----------
export const TT_SCOPES = ["user.info.basic", "video.publish", "video.upload"] as const;
/** El access_token se renueva cuando le faltan menos de 10 minutos. */
export const MARGEN_REFRESCO_MS = 10 * 60e3;

export type TokensTikTok = {
  access_token: string;
  refresh_token: string;
  open_id: string;
  scope: string;
  /** Vencimientos en milisegundos (época Unix). */
  venceAcceso: number;
  venceRefresco: number;
  /** Momentos (ms) de los inicios de publicación de las últimas 24 h, para respetar los límites de TikTok. */
  inicios: number[];
};

export type RespuestaToken = {
  access_token?: string; refresh_token?: string; open_id?: string; scope?: string;
  expires_in?: number; refresh_expires_in?: number;
  error?: string; error_description?: string;
};

/**
 * Convierte la respuesta de /v2/oauth/token/ en lo que se guarda. El refresh_token rota en cada refresco:
 * se guarda siempre el nuevo (y su nuevo vencimiento); si TikTok no lo devuelve, se conserva el anterior.
 */
export function tokensDeRespuesta(j: RespuestaToken, ahora: number, previo?: TokensTikTok): TokensTikTok {
  if (!j.access_token) throw new Error(j.error_description || j.error || "TikTok no devolvió el permiso.");
  const refresh = j.refresh_token || previo?.refresh_token;
  const open_id = j.open_id || previo?.open_id;
  if (!refresh || !open_id) throw new Error("TikTok no devolvió el permiso permanente. Vuelve a conectar la cuenta.");
  return {
    access_token: j.access_token,
    refresh_token: refresh,
    open_id,
    scope: j.scope || previo?.scope || "",
    venceAcceso: ahora + (j.expires_in ?? 86400) * 1000,
    venceRefresco: j.refresh_token || !previo ? ahora + (j.refresh_expires_in ?? 365 * 86400) * 1000 : previo.venceRefresco,
    inicios: previo?.inicios ?? [],
  };
}

/** VIGENTE: se usa tal cual · REFRESCAR: hay que renovarlo antes de usarlo · VENCIDO: hay que volver a conectar. */
export function estadoTokens(t: Pick<TokensTikTok, "venceAcceso" | "venceRefresco">, ahora: number): "VIGENTE" | "REFRESCAR" | "VENCIDO" {
  if (t.venceAcceso - ahora > MARGEN_REFRESCO_MS) return "VIGENTE";
  return t.venceRefresco > ahora ? "REFRESCAR" : "VENCIDO";
}

export const faltanScopes = (scope: string) => TT_SCOPES.filter((s) => !scope.split(/[,\s]+/).includes(s));

// ---------- Límites: 6 inicios por minuto por token y unos 15 posts al día por cuenta ----------
export const MAX_INICIOS_MINUTO = 6;
export const MAX_POSTS_DIA = 15;

export function puedeIniciar(inicios: number[], ahora: number): { ok: true } | { ok: false; motivo: string } {
  if (inicios.filter((t) => ahora - t < 24 * 3600e3).length >= MAX_POSTS_DIA)
    return { ok: false, motivo: `TikTok admite unos ${MAX_POSTS_DIA} posts al día por cuenta: se retoma mañana.` };
  if (inicios.filter((t) => ahora - t < 60e3).length >= MAX_INICIOS_MINUTO)
    return { ok: false, motivo: `TikTok admite ${MAX_INICIOS_MINUTO} inicios por minuto: se retoma en la siguiente llamada.` };
  return { ok: true };
}

/** Agrega un inicio y descarta los de hace más de 24 horas. */
export const anotarInicio = (inicios: number[], ahora: number) => [...inicios.filter((t) => ahora - t < 24 * 3600e3), ahora];

// ---------- Troceo del archivo (FILE_UPLOAD) ----------
export const MB = 1024 * 1024;
export const TROZO_MIN = 5 * MB;
export const TROZO_MAX = 64 * MB;
export const TROZO_FINAL_MAX = 128 * MB;
export const TROZO = 10 * MB;

export type Troceo = { chunk_size: number; total_chunk_count: number; rangos: { ini: number; fin: number }[] };

/**
 * Reparte `total` bytes en trozos de `trozo` (de 5 a 64 MB). El último se lleva el resto, así que puede medir
 * hasta casi el doble (máx. 128 MB). Un archivo de menos de 5 MB (o que cabe en un trozo) va entero.
 * Los rangos son inclusivos, listos para «Content-Range: bytes ini-fin/total».
 */
export function trocear(total: number, trozo = TROZO): Troceo {
  if (!Number.isInteger(total) || total <= 0) throw new Error("El video está vacío.");
  if (!Number.isInteger(trozo) || trozo < TROZO_MIN || trozo > TROZO_MAX) throw new Error("El trozo debe medir entre 5 y 64 MB.");
  if (total < TROZO_MIN || total <= trozo) return { chunk_size: total, total_chunk_count: 1, rangos: [{ ini: 0, fin: total - 1 }] };
  const n = Math.floor(total / trozo);
  if (n > 1000) throw new Error("El video es demasiado grande para TikTok (más de 1.000 trozos).");
  const rangos = Array.from({ length: n }, (_, i) => ({ ini: i * trozo, fin: i === n - 1 ? total - 1 : (i + 1) * trozo - 1 }));
  return { chunk_size: trozo, total_chunk_count: n, rangos };
}

// ---------- Ficha ----------
export const PRIVACIDADES = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"] as const;
export type Privacidad = (typeof PRIVACIDADES)[number];
export const PRIVACIDAD_N: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Todos",
  MUTUAL_FOLLOW_FRIENDS: "Amigos (seguidores que sigues)",
  FOLLOWER_OF_CREATOR: "Seguidores",
  SELF_ONLY: "Solo yo",
};
export const privacidadN = (k: string) => PRIVACIDAD_N[k] ?? k;
export const AVISO_SIN_AUDITORIA = "Solo yo hasta que TikTok apruebe la app";
export const TITULO_MAX = 2200;

/** Lo que devuelve creator_info/query, ya normalizado. */
export type CreadorTikTok = {
  usuario: string; nombre: string; avatar: string;
  opciones: string[];
  comentariosOff: boolean; duoOff: boolean; stitchOff: boolean;
  maxSeg: number;
};

/** Pieza.tiktok: lo que el socio confirmó en la ficha. */
export const FichaSchema = z.object({
  privacidad: z.enum(PRIVACIDADES),
  comentarios: z.boolean(),
  duo: z.boolean(),
  stitch: z.boolean(),
  /** null = no es contenido comercial. */
  marca: z.object({ propia: z.boolean(), terceros: z.boolean() }).nullable(),
  aceptado: z.object({ fecha: z.string().min(10), socioId: z.string().min(1), socio: z.string() }),
});
export type FichaTikTok = z.infer<typeof FichaSchema>;

/** Lee Pieza.tiktok; null si falta o no está completa (la pieza muestra «TikTok: falta confirmar»). */
export function leerFicha(json: unknown): FichaTikTok | null {
  const r = FichaSchema.safeParse(json);
  return r.success ? r.data : null;
}

/** Sin auditoría, TikTok solo deja publicar en privado. */
export const privacidadesPermitidas = (opciones: string[], auditada: boolean) => (auditada ? opciones : opciones.filter((o) => o === "SELF_ONLY"));

export type EntradaFicha = {
  privacidad: string; comentarios: boolean; duo: boolean; stitch: boolean;
  comercial: boolean; marcaPropia: boolean; marcaTerceros: boolean; acepta: boolean;
};
type Contexto = { duracionSeg: number | null; auditada: boolean };

/**
 * Valida lo que el socio marcó contra lo que TikTok permite a ese creador en este momento.
 * Devuelve los datos listos para guardar (sin «aceptado») o el motivo por el que no se puede.
 */
export function validarFicha(x: EntradaFicha, c: CreadorTikTok, ctx: Contexto): { ok: true; datos: Omit<FichaTikTok, "aceptado"> } | { ok: false; error: string } {
  const no = (error: string) => ({ ok: false as const, error });
  if (ctx.duracionSeg && c.maxSeg && ctx.duracionSeg > c.maxSeg)
    return no(`El video dura ${ctx.duracionSeg} s y esta cuenta de TikTok admite hasta ${c.maxSeg} s: no se puede programar.`);
  if (!x.privacidad) return no("Elige quién puede ver el video.");
  if (!(PRIVACIDADES as readonly string[]).includes(x.privacidad) || !c.opciones.includes(x.privacidad))
    return no("Esa privacidad ya no está entre las opciones de la cuenta de TikTok. Elige otra.");
  if (!privacidadesPermitidas(c.opciones, ctx.auditada).includes(x.privacidad)) return no(`${AVISO_SIN_AUDITORIA}: elige «Solo yo».`);
  if (x.comentarios && c.comentariosOff) return no("La cuenta tiene los comentarios desactivados en TikTok.");
  if (x.duo && c.duoOff) return no("La cuenta tiene los dúos desactivados en TikTok.");
  if (x.stitch && c.stitchOff) return no("La cuenta tiene el stitch desactivado en TikTok.");
  if (x.comercial && !x.marcaPropia && !x.marcaTerceros) return no("Indica si el contenido promociona tu marca, contenido de marca o ambos.");
  if (x.comercial && x.marcaTerceros && x.privacidad === "SELF_ONLY") return no("El contenido de marca no puede ser privado. Cambia la privacidad o quita «Contenido de marca».");
  if (!x.acepta) return no("Marca la casilla de aceptación para confirmar.");
  return {
    ok: true,
    datos: {
      privacidad: x.privacidad as Privacidad, comentarios: x.comentarios, duo: x.duo, stitch: x.stitch,
      marca: x.comercial ? { propia: x.marcaPropia, terceros: x.marcaTerceros } : null,
    },
  };
}

/** Antes de publicar: ¿lo confirmado en la ficha sigue valiendo para el creador? Devuelve el motivo si no. */
export function fichaVigente(f: FichaTikTok, c: CreadorTikTok, ctx: Contexto): string | null {
  const r = validarFicha({
    privacidad: f.privacidad,
    // Si el creador desactivó una interacción después de confirmar, se publica con ella desactivada (no es motivo de error).
    comentarios: f.comentarios && !c.comentariosOff, duo: f.duo && !c.duoOff, stitch: f.stitch && !c.stitchOff,
    comercial: !!f.marca, marcaPropia: !!f.marca?.propia, marcaTerceros: !!f.marca?.terceros, acepta: true,
  }, c, ctx);
  return r.ok ? null : `${r.error} Vuelve a confirmar los datos de TikTok en la ficha.`;
}

/** post_info de /v2/post/publish/video/init/ a partir de la ficha. */
export function postInfo(f: FichaTikTok, c: CreadorTikTok, titulo: string) {
  return {
    title: [...titulo].slice(0, TITULO_MAX).join(""),
    privacy_level: f.privacidad,
    disable_comment: !f.comentarios || c.comentariosOff,
    disable_duet: !f.duo || c.duoOff,
    disable_stitch: !f.stitch || c.stitchOff,
    brand_organic_toggle: !!f.marca?.propia,
    brand_content_toggle: !!f.marca?.terceros,
  };
}

/** post_info de /v2/post/publish/content/init/ (modo foto): título corto, descripción y solo «Permitir comentarios». */
export const TITULO_FOTO_MAX = 90;
export const DESCRIPCION_FOTO_MAX = 4000;
export function postInfoFoto(f: FichaTikTok, c: CreadorTikTok, titulo: string, descripcion: string) {
  return {
    title: [...titulo].slice(0, TITULO_FOTO_MAX).join(""),
    description: [...descripcion].slice(0, DESCRIPCION_FOTO_MAX).join(""),
    privacy_level: f.privacidad,
    disable_comment: !f.comentarios || c.comentariosOff,
    auto_add_music: true,
    brand_organic_toggle: !!f.marca?.propia,
    brand_content_toggle: !!f.marca?.terceros,
  };
}

/** Texto de aceptación que TikTok exige mostrar antes de confirmar. */
export const ENLACE_MUSICA = "https://www.tiktok.com/legal/page/global/music-usage-confirmation/en";
export const ENLACE_MARCA = "https://www.tiktok.com/legal/page/global/bc-policy/en";
