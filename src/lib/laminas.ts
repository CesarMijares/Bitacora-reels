/**
 * Imágenes y carruseles · lógica pura (sin base de datos ni red): validación de `laminas.json`, lectura de las
 * láminas entregadas y armado de las llamadas de Instagram y Facebook. La usan el servidor, la ficha y las pruebas.
 */
import { z } from "zod";

export type TipoLaminas = "IMAGEN" | "CARRUSEL";
export const esDeLaminas = (tipo: string): tipo is TipoLaminas => tipo === "IMAGEN" || tipo === "CARRUSEL";

// ---------- laminas.json ----------
export const FORMATOS_LAMINA = ["1080x1350", "1080x1080"] as const;
export const ROLES = ["portada", "dato", "explicacion", "cierre"] as const;
export const MIN_CARRUSEL = 5;
export const MAX_CARRUSEL = 10;
export const MAX_TITULAR = 8;
export const MAX_TEXTO = 30;

export const palabras = (s: string) => s.replace(/\*/g, "").trim().split(/\s+/).filter(Boolean).length;

const Lamina = z.object({
  n: z.number().int().positive(),
  rol: z.enum(ROLES),
  titular: z.string().trim().min(1),
  texto: z.string().trim().default(""),
  cifra: z.union([z.string(), z.number()]).transform(String).optional(),
  visual: z.string().trim().min(1),
});
const Guion = z.object({
  titulo: z.string().trim().min(1),
  formato: z.string().transform((s) => s.replace("×", "x").replace(/\s/g, "")).pipe(z.enum(FORMATOS_LAMINA)).default("1080x1350"),
  laminas: z.array(Lamina).min(1),
});
export type LaminaGuion = z.infer<typeof Lamina>;
export type GuionLaminas = z.infer<typeof Guion>;

const CAMPO: Record<string, string> = { titulo: "título", formato: "formato (1080x1350 o 1080x1080)", laminas: "láminas", n: "n", rol: "rol (portada, dato, explicacion o cierre)", titular: "titular", texto: "texto", cifra: "cifra", visual: "visual (qué se ve)" };

/**
 * Valida un `laminas.json`. Devuelve el guion normalizado o la lista completa de errores, en español,
 * para que quien lo escribió los corrija todos de una vez.
 */
export function validarLaminas(json: unknown, tipo: TipoLaminas): { ok: true; datos: GuionLaminas } | { ok: false; errores: string[] } {
  const r = Guion.safeParse(json);
  if (!r.success) {
    return { ok: false, errores: r.error.issues.map((i) => {
      const donde = typeof i.path[1] === "number" ? `Lámina ${i.path[1] + 1}: ` : "";
      return `${donde}falta o no es válido «${CAMPO[String(i.path.at(-1))] ?? i.path.join(".")}».`;
    }) };
  }
  const g = r.data, ls = g.laminas, e: string[] = [];
  if (tipo === "IMAGEN" && ls.length !== 1) e.push(`Una imagen lleva 1 lámina (hay ${ls.length}).`);
  if (tipo === "CARRUSEL" && (ls.length < MIN_CARRUSEL || ls.length > MAX_CARRUSEL)) e.push(`Un carrusel lleva de ${MIN_CARRUSEL} a ${MAX_CARRUSEL} láminas (hay ${ls.length}).`);
  ls.forEach((l, i) => {
    const L = `Lámina ${i + 1}: `;
    if (l.n !== i + 1) e.push(`${L}«n» debe ser ${i + 1} (las láminas van numeradas en orden desde 1).`);
    if (palabras(l.titular) > MAX_TITULAR) e.push(`${L}el titular tiene ${palabras(l.titular)} palabras (máximo ${MAX_TITULAR}).`);
    if (palabras(l.texto) > MAX_TEXTO) e.push(`${L}el texto tiene ${palabras(l.texto)} palabras (máximo ${MAX_TEXTO}).`);
    if (l.cifra !== undefined && (!/\d/.test(l.cifra) || l.cifra.length > 16)) e.push(`${L}la cifra va en dígitos y corta (por ejemplo «1.300» o «98 %»).`);
  });
  if (tipo === "CARRUSEL" && ls.length) {
    if (ls[0].rol !== "portada") e.push("Lámina 1: la primera es el gancho y lleva el rol «portada».");
    if (ls.at(-1)!.rol !== "cierre") e.push(`Lámina ${ls.length}: la última es el cierre del canal y lleva el rol «cierre».`);
    ls.slice(1, -1).forEach((l, i) => { if (l.rol === "portada" || l.rol === "cierre") e.push(`Lámina ${i + 2}: el rol «${l.rol}» solo va en la ${l.rol === "portada" ? "primera" : "última"} lámina.`); });
  }
  return e.length ? { ok: false, errores: e } : { ok: true, datos: g };
}

// ---------- Notas de la bitácora ----------
const BLOB = String.raw`https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/\S+`;
/** «Archivos: laminas=<url>» en la nota del guion. */
export const urlGuionLaminas = (nota?: string | null) => new RegExp(`laminas=(${BLOB}\\.json)`, "i").exec(nota ?? "")?.[1] ?? null;
export const esLaminasJson = (url: string) => /\.blob\.vercel-storage\.com\/.*laminas[^/]*\.json$/i.test(url);
export const esImagenSubida = (url: string) => new RegExp(`^${BLOB}\\.(png|jpe?g)$`, "i").test(url);

/** Nota con la que queda registrada la entrega del arte final: «Láminas (3): <url> <url> <url>». */
export const notaLaminas = (urls: string[], extra?: string) => `Láminas (${urls.length}): ${urls.join(" ")}${extra?.trim() ? `\n${extra.trim()}` : ""}`;
export function laminasDeNota(nota?: string | null): string[] {
  const m = /Láminas \(\d+\): ([^\n]+)/.exec(nota ?? "");
  return m ? m[1].split(/\s+/).filter(esImagenSubida) : [];
}

type Ev = { etapa: string; nota: string | null; estadoNuevo: string };
/** Imágenes de la última entrega del arte final (en orden). Vacío si todavía no hay. */
export function laminasDe(p: { eventos: Ev[] }): string[] {
  for (const e of [...p.eventos].reverse()) {
    if (e.etapa !== "diseno") continue;
    const urls = laminasDeNota(e.nota);
    if (urls.length) return urls;
  }
  return [];
}

/** ¿La cantidad de imágenes entregadas corresponde al tipo de pieza? Devuelve el motivo si no. */
export function errorEntrega(urls: string[], tipo: TipoLaminas, piezaId: number): string | null {
  if (tipo === "IMAGEN" && urls.length !== 1) return `Una imagen se entrega con 1 lámina (llegaron ${urls.length}).`;
  if (tipo === "CARRUSEL" && (urls.length < MIN_CARRUSEL || urls.length > MAX_CARRUSEL)) return `Un carrusel se entrega con ${MIN_CARRUSEL} a ${MAX_CARRUSEL} láminas (llegaron ${urls.length}).`;
  if (new Set(urls).size !== urls.length) return "Hay una lámina repetida.";
  const mal = urls.find((u) => !esImagenSubida(u) || !u.includes(`/piezas/${piezaId}/`));
  return mal ? `Esta lámina no es una imagen PNG o JPG subida a esta pieza: ${mal}` : null;
}

/** Dirección de una lámina en nuestro dominio (JPEG, sin redirecciones): la que leen Instagram y TikTok. */
export const rutaLamina = (app: string, piezaId: number, n: number) => `${app.replace(/\/$/, "")}/api/laminas/${piezaId}/${n}`;

// ---------- Instagram: contenedores ----------
export type Params = Record<string, string>;
export type PlanInstagram =
  | { tipo: "imagen"; contenedor: Params }
  | { tipo: "carrusel"; hijos: Params[]; padre: (ids: string[]) => Params };

/**
 * Parámetros de POST /{ig-id}/media. Una imagen: un solo contenedor con `image_url` y el texto.
 * Varias: un contenedor por imagen con `is_carousel_item=true` y después el contenedor `CAROUSEL` con los hijos
 * (el texto va solo en el contenedor padre). Luego se publica con `media_publish`.
 */
export function planInstagram(urls: string[], caption: string): PlanInstagram {
  if (!urls.length) throw new Error("No hay láminas para publicar.");
  if (urls.length === 1) return { tipo: "imagen", contenedor: { image_url: urls[0], caption } };
  if (urls.length > 10) throw new Error("Instagram admite hasta 10 imágenes por carrusel.");
  return {
    tipo: "carrusel",
    hijos: urls.map((u) => ({ image_url: u, is_carousel_item: "true" })),
    padre: (ids) => {
      if (ids.length !== urls.length) throw new Error("Falta el contenedor de alguna lámina.");
      return { media_type: "CAROUSEL", children: ids.join(","), caption };
    },
  };
}

// ---------- Facebook: fotos de la página ----------
export type PlanFacebook =
  | { tipo: "foto"; foto: Params }
  | { tipo: "varias"; fotos: Params[]; post: (ids: string[]) => Params };

/**
 * Una imagen: POST /{page}/photos publicada con su texto. Varias: cada foto se sube con `published=false`
 * y después POST /{page}/feed con el texto y `attached_media[i]={"media_fbid":"<id>"}` en el mismo orden.
 */
export function planFacebook(urls: string[], texto: string): PlanFacebook {
  if (!urls.length) throw new Error("No hay láminas para publicar.");
  if (urls.length === 1) return { tipo: "foto", foto: { url: urls[0], caption: texto, published: "true" } };
  return {
    tipo: "varias",
    fotos: urls.map((u) => ({ url: u, published: "false" })),
    post: (ids) => {
      if (ids.length !== urls.length) throw new Error("Falta subir alguna lámina.");
      return { message: texto, ...Object.fromEntries(ids.map((id, i) => [`attached_media[${i}]`, JSON.stringify({ media_fbid: id })])) };
    },
  };
}
